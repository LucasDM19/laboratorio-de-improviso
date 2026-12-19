import type { TentativaParaRevisao } from './revisao';

/**
 * Diagnóstico inicial (issue #49): três etapas curtas (braço, ouvido e uma jam) que posicionam a
 * pessoa num nível da trilha. O resultado fica guardado como uma tentativa "diagnostico" com o
 * nível no alvo; o mais recente vale, e dá para refazer.
 */

export const EXERCICIO_DIAGNOSTICO = 'diagnostico';

export const ETAPAS_DO_DIAGNOSTICO = {
  braco: { tipo: 'nota', regiao: 'v', quantidade: 8 },
  ouvido: { tipo: 'intervalo-melodico', nivel: 2, quantidade: 8 },
  jam: { missao: 'dois-acordes-uma-nota' },
} as const;

export interface ResultadosDoDiagnostico {
  /** Fração de acertos (0–1). */
  braco: number;
  ouvido: number;
  /** A missão de jam foi cumprida. */
  jam: boolean;
}

export interface Posicao {
  nivel: 1 | 2 | 3;
  /** Por que esse nível, em uma frase. */
  explicacao: string;
}

/** Limites para pular níveis: acha notas com folga e acompanha a troca de acordes. */
export const LIMITES = { braco2: 0.75, braco3: 0.875, ouvido3: 0.75 } as const;

export function posicionar(r: ResultadosDoDiagnostico): Posicao {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (r.braco < LIMITES.braco2 || !r.jam) {
    const falta =
      r.braco < LIMITES.braco2
        ? `você achou ${pct(r.braco)} das notas na posição V`
        : 'a troca de A7 para D7 ainda não saiu';
    return {
      nivel: 1,
      explicacao: `Comece pelo nível 1: ${falta}, e o nível 1 trabalha justamente isso, com calma.`,
    };
  }
  if (r.braco >= LIMITES.braco3 && r.ouvido >= LIMITES.ouvido3) {
    return {
      nivel: 3,
      explicacao: `Você achou ${pct(r.braco)} das notas, reconheceu ${pct(r.ouvido)} dos intervalos e acompanhou a troca de acordes. Dá para começar no nível 3.`,
    };
  }
  return {
    nivel: 2,
    explicacao: `Você acha as notas (${pct(r.braco)}) e acompanhou a troca de acordes. O nível 2 começa a mirar nas notas de cada acorde${r.ouvido < LIMITES.ouvido3 ? ' e treina o ouvido para os intervalos' : ''}.`,
  };
}

/** Nível do diagnóstico mais recente, ou null se nunca foi feito. */
export function nivelDoDiagnostico(
  tentativas: readonly Pick<TentativaParaRevisao, 'exercicio' | 'alvo' | 'data'>[],
): 1 | 2 | 3 | null {
  const ultimo = tentativas
    .filter((t) => t.exercicio === EXERCICIO_DIAGNOSTICO)
    .reduce<(typeof tentativas)[number] | null>(
      (a, t) => (a === null || t.data >= a.data ? t : a),
      null,
    );
  const n = Number(ultimo?.alvo);
  return n === 1 || n === 2 || n === 3 ? n : null;
}
