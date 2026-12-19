import { z } from 'zod';
import type { BancoLab, Gravacao, Tentativa } from './banco';

export const FORMATO_BACKUP = 'laboratorio-de-improviso/backup';
/** Versão 2 (issue #50): pode levar as gravações do diário junto. A 1 continua sendo lida. */
export const VERSAO_BACKUP = 2;

const SchemaTentativa = z.object({
  exercicio: z.string().min(1),
  alvo: z.string(),
  resposta: z.string().nullable(),
  acerto: z.boolean(),
  latenciaMs: z.number().nonnegative().nullable(),
  data: z.number().int().nonnegative(),
  detalhes: z.record(z.string(), z.unknown()).optional(),
});

const SchemaGravacaoNoBackup = z.object({
  data: z.number().int().nonnegative(),
  tipo: z.string().min(1),
  duracaoMs: z.number().nonnegative(),
  titulo: z.string(),
  estilo: z.string(),
  tom: z.string(),
  bpm: z.number().positive(),
  missao: z.string().optional(),
  pontuacao: z.number().min(0).max(1).optional(),
  notas: z.number().int().nonnegative(),
  /** O áudio em base64. */
  audio: z.string(),
});
type GravacaoNoBackup = z.infer<typeof SchemaGravacaoNoBackup>;

export const SchemaBackup = z.object({
  formato: z.literal(FORMATO_BACKUP),
  versao: z.union([z.literal(1), z.literal(VERSAO_BACKUP)]),
  exportadoEm: z.string(),
  tentativas: z.array(SchemaTentativa),
  gravacoes: z.array(SchemaGravacaoNoBackup).optional(),
});
export type Backup = z.infer<typeof SchemaBackup>;

export type NovaTentativa = Omit<Tentativa, 'id'>;

/** Guarda uma tentativa e devolve o id gerado. */
export async function registrarTentativa(db: BancoLab, t: NovaTentativa): Promise<number> {
  // Com chave `++id`, o Dexie sempre devolve o número gerado.
  return (await db.tentativas.add(SchemaTentativa.parse(t) as NovaTentativa)) as number;
}

/** Tentativas em ordem cronológica, opcionalmente de um exercício e/ou a partir de uma data. */
export async function listarTentativas(
  db: BancoLab,
  filtro: { exercicio?: string; desde?: number } = {},
): Promise<Tentativa[]> {
  const desde = filtro.desde ?? 0;
  if (filtro.exercicio !== undefined) {
    return db.tentativas
      .where('[exercicio+data]')
      .between([filtro.exercicio, desde], [filtro.exercicio, Number.MAX_SAFE_INTEGER])
      .toArray();
  }
  return db.tentativas.where('data').aboveOrEqual(desde).sortBy('data');
}

function paraBase64(bytes: ArrayBuffer): string {
  const u8 = new Uint8Array(bytes);
  let bin = '';
  // Em pedaços: String.fromCharCode com milhões de argumentos estoura a pilha.
  for (let i = 0; i < u8.length; i += 0x8000) {
    bin += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function deBase64(texto: string): ArrayBuffer {
  const bin = atob(texto);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}

/**
 * Cópia de segurança, em um objeto pronto para `JSON.stringify`. As gravações do diário só vão
 * junto quando pedido, porque podem ocupar muitos megabytes.
 */
export async function exportar(
  db: BancoLab,
  agora = new Date(),
  opcoes: { gravacoes?: boolean } = {},
): Promise<Backup> {
  const tentativas = (await db.tentativas.orderBy('data').toArray()).map(({ id: _id, ...t }) => t);
  const backup: Backup = {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    exportadoEm: agora.toISOString(),
    tentativas,
  };
  if (opcoes.gravacoes) {
    backup.gravacoes = (await db.gravacoes.orderBy('data').toArray()).map(
      ({ id: _id, audio, ...g }) => ({ ...g, audio: paraBase64(audio) }),
    );
  }
  return backup;
}

export interface ResumoDoBackup {
  tentativas: number;
  gravacoes: number;
  /** Data da tentativa mais antiga e da mais recente (ms), ou null sem tentativas. */
  primeira: number | null;
  ultima: number | null;
  exportadoEm: string;
}

/** Valida um backup (o JSON já lido) e resume o que ele tem, sem gravar nada. */
export function lerBackup(dados: unknown): { backup: Backup; resumo: ResumoDoBackup } {
  const resultado = SchemaBackup.safeParse(dados);
  if (!resultado.success) {
    throw new Error(`Backup inválido: ${z.prettifyError(resultado.error)}`);
  }
  const backup = resultado.data;
  const datas = backup.tentativas.map((t) => t.data);
  return {
    backup,
    resumo: {
      tentativas: backup.tentativas.length,
      gravacoes: backup.gravacoes?.length ?? 0,
      primeira: datas.length ? Math.min(...datas) : null,
      ultima: datas.length ? Math.max(...datas) : null,
      exportadoEm: backup.exportadoEm,
    },
  };
}

function chave(t: NovaTentativa) {
  return `${t.exercicio}|${t.data}|${t.alvo}`;
}

const chaveGravacao = (g: Pick<GravacaoNoBackup, 'data' | 'titulo'>) => `${g.data}|${g.titulo}`;

/**
 * Restaura um backup. "mesclar" (padrão) acrescenta só o que ainda não existe (tentativas com o
 * mesmo exercício, data e alvo; gravações com a mesma data e título); "substituir" apaga antes
 * as tentativas e, se o backup trouxer gravações, também as gravações. Valida o arquivo inteiro
 * antes de gravar e grava numa transação: um arquivo inválido não muda nada.
 */
export async function importar(
  db: BancoLab,
  dados: unknown,
  modo: 'mesclar' | 'substituir' = 'mesclar',
): Promise<{ tentativas: number; gravacoes: number }> {
  const { backup } = lerBackup(dados);
  const entrada = backup.tentativas as NovaTentativa[];
  const gravacoes = backup.gravacoes;
  return db.transaction('rw', db.tentativas, db.gravacoes, async () => {
    if (modo === 'substituir') {
      await db.tentativas.clear();
      if (gravacoes) await db.gravacoes.clear();
    }
    const existentes = new Set((await db.tentativas.toArray()).map(chave));
    const novas = entrada.filter((t) => {
      const k = chave(t);
      if (existentes.has(k)) return false;
      existentes.add(k);
      return true;
    });
    await db.tentativas.bulkAdd(novas);

    let gravacoesNovas = 0;
    if (gravacoes) {
      const jaTem = new Set((await db.gravacoes.toArray()).map(chaveGravacao));
      const entram = gravacoes.filter((g) => {
        const k = chaveGravacao(g);
        if (jaTem.has(k)) return false;
        jaTem.add(k);
        return true;
      });
      await db.gravacoes.bulkAdd(
        entram.map((g) => ({ ...g, audio: deBase64(g.audio) }) as Omit<Gravacao, 'id'>),
      );
      gravacoesNovas = entram.length;
    }
    return { tentativas: novas.length, gravacoes: gravacoesNovas };
  });
}
