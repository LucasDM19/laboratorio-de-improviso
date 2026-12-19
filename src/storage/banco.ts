import Dexie, { type EntityTable } from 'dexie';

/** Uma tentativa de exercício, como fica guardada no aparelho. */
export interface Tentativa {
  id?: number;
  /** Identificador do exercício, ex.: "braco:achar-nota". */
  exercicio: string;
  /** O que foi pedido, ex.: "A2" ou "corda 5, casa 3". */
  alvo: string;
  /** O que a pessoa respondeu ou tocou; `null` quando o tempo acabou. */
  resposta: string | null;
  acerto: boolean;
  /** Tempo até a resposta, em ms; `null` quando não houve resposta. */
  latenciaMs: number | null;
  /** Momento da tentativa (ms desde 1970, `Date.now()`). */
  data: number;
  /** Dados extras do exercício (cents, notas no caminho...). */
  detalhes?: Record<string, unknown>;
}

/** Uma gravação de jam para o diário (issue #39). O áudio fica como bytes, que todo navegador guarda. */
export interface Gravacao {
  id?: number;
  /** Momento da gravação (ms desde 1970). */
  data: number;
  audio: ArrayBuffer;
  /** Tipo MIME do áudio, ex.: "audio/webm;codecs=opus". */
  tipo: string;
  duracaoMs: number;
  titulo: string;
  estilo: string;
  tom: string;
  bpm: number;
  /** Missão da jam, se houve. */
  missao?: string;
  /** Pontuação da missão (0–1), se houve. */
  pontuacao?: number;
  /** Notas registradas pelo microfone. */
  notas: number;
}

export type BancoLab = Dexie & {
  tentativas: EntityTable<Tentativa, 'id'>;
  gravacoes: EntityTable<Gravacao, 'id'>;
};

/**
 * Migrações do esquema, em ordem. Nunca altere uma versão já publicada: acrescente uma nova
 * com o esquema completo e, se precisar converter dados, um `upgrade`.
 * Índices: `[exercicio+data]` atende "tentativas do exercício X desde a data Y".
 */
export const MIGRACOES: readonly {
  versao: number;
  esquema: Record<string, string>;
  upgrade?: Parameters<ReturnType<Dexie['version']>['upgrade']>[0];
}[] = [
  { versao: 1, esquema: { tentativas: '++id, exercicio, data, [exercicio+data]' } },
  {
    versao: 2,
    esquema: { tentativas: '++id, exercicio, data, [exercicio+data]', gravacoes: '++id, data' },
  },
];

export const VERSAO_ATUAL = Math.max(...MIGRACOES.map((m) => m.versao));

export function abrirBanco(nome = 'laboratorio-de-improviso'): BancoLab {
  const db = new Dexie(nome) as BancoLab;
  for (const m of MIGRACOES) {
    const v = db.version(m.versao).stores(m.esquema);
    if (m.upgrade) v.upgrade(m.upgrade);
  }
  return db;
}
