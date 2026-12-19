import { z } from 'zod';
import type { BancoLab, Tentativa } from './banco';

export const FORMATO_BACKUP = 'laboratorio-de-improviso/backup';
export const VERSAO_BACKUP = 1;

const SchemaTentativa = z.object({
  exercicio: z.string().min(1),
  alvo: z.string(),
  resposta: z.string().nullable(),
  acerto: z.boolean(),
  latenciaMs: z.number().nonnegative().nullable(),
  data: z.number().int().nonnegative(),
  detalhes: z.record(z.string(), z.unknown()).optional(),
});

export const SchemaBackup = z.object({
  formato: z.literal(FORMATO_BACKUP),
  versao: z.literal(VERSAO_BACKUP),
  exportadoEm: z.string(),
  tentativas: z.array(SchemaTentativa),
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

/** Cópia de segurança de tudo, em um objeto pronto para `JSON.stringify`. */
export async function exportar(db: BancoLab, agora = new Date()): Promise<Backup> {
  const tentativas = (await db.tentativas.orderBy('data').toArray()).map(({ id: _id, ...t }) => t);
  return {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    exportadoEm: agora.toISOString(),
    tentativas,
  };
}

function chave(t: NovaTentativa) {
  return `${t.exercicio}|${t.data}|${t.alvo}`;
}

/**
 * Restaura um backup. "mesclar" (padrão) acrescenta só o que ainda não existe (mesmo exercício,
 * data e alvo); "substituir" apaga tudo antes. Valida o arquivo inteiro antes de gravar e grava
 * numa transação: um arquivo inválido não muda nada. Devolve quantas tentativas entraram.
 */
export async function importar(
  db: BancoLab,
  dados: unknown,
  modo: 'mesclar' | 'substituir' = 'mesclar',
): Promise<number> {
  const resultado = SchemaBackup.safeParse(dados);
  if (!resultado.success) {
    throw new Error(`Backup inválido: ${z.prettifyError(resultado.error)}`);
  }
  const entrada = resultado.data.tentativas as NovaTentativa[];
  return db.transaction('rw', db.tentativas, async () => {
    if (modo === 'substituir') await db.tentativas.clear();
    const existentes = new Set((await db.tentativas.toArray()).map(chave));
    const novas = entrada.filter((t) => {
      const k = chave(t);
      if (existentes.has(k)) return false;
      existentes.add(k);
      return true;
    });
    await db.tentativas.bulkAdd(novas);
    return novas.length;
  });
}
