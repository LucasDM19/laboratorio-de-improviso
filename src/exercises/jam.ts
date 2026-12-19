import { Note } from 'tonal';
import {
  acorde,
  type CompassoHarmonico,
  type Conjunto,
  escala,
  grauDoIntervalo,
  type IdEstilo,
  nomeDoMidi,
  type TipoAcorde,
} from '../core';

/**
 * Lógica pura da jam guiada (issue #37): notas-alvo do acorde da vez, onde cada nota tocada
 * caiu na forma e como ela se relaciona com o acorde. O registro alimenta as missões (#38).
 */

const TIPO_DA_CIFRA: Record<string, TipoAcorde> = {
  '': 'maior',
  m: 'menor',
  '7': '7',
  maj7: 'maj7',
  m7: 'm7',
  m7b5: 'm7b5',
  dim: 'diminuto',
  dim7: 'dim7',
  aug: 'aumentado',
};

/** Notas do acorde do compasso, com os graus (1, 3, 5, b7...). */
export function alvosDoCompasso(c: Pick<CompassoHarmonico, 'raiz' | 'tipo'>): Conjunto {
  const tipo = TIPO_DA_CIFRA[c.tipo];
  if (!tipo) throw new Error(`Tipo de acorde não suportado: ${c.tipo}`);
  return acorde(c.raiz, tipo);
}

export interface PosicaoNaForma {
  /** Índice do compasso na progressão (0 a N−1). */
  indice: number;
  /** Batida dentro do compasso, de 0 a 3,999 (4/4). */
  batida: number;
  /** Volta da forma, a partir de 1. */
  volta: number;
}

export const BATIDAS_POR_COMPASSO = 4;

/** Converte batidas desde o início da base em compasso, batida e volta. */
export function posicaoNaForma(batidas: number, totalCompassos: number): PosicaoNaForma {
  if (totalCompassos <= 0) throw new Error('Progressão vazia');
  const b = Math.max(0, batidas);
  const compassoAbsoluto = Math.floor(b / BATIDAS_POR_COMPASSO);
  return {
    indice: compassoAbsoluto % totalCompassos,
    batida: b - compassoAbsoluto * BATIDAS_POR_COMPASSO,
    volta: Math.floor(compassoAbsoluto / totalCompassos) + 1,
  };
}

export interface NotaDaJam {
  midi: number;
  /** Nome com oitava, ex.: "C#4". */
  nome: string;
  /** Instante em ms desde o começo da jam (já descontada a latência de entrada). */
  t: number;
  /** Batidas desde o começo da base, ou null se a base não estava tocando. */
  batidas: number | null;
  /** Compasso (índice) e volta em que a nota caiu. */
  indice: number;
  volta: number;
  batida: number;
  cifra: string;
  /** Grau da nota em relação à raiz do acorde da vez, ex.: "3", "b7", "#4". */
  grau: string;
  /** A nota faz parte do acorde da vez. */
  doAcorde: boolean;
}

const croma = (n: string) => Note.chroma(n) ?? -1;

/** Grau de uma classe de altura em relação à raiz do acorde, com a grafia mais usual. */
export function grauNoAcorde(midi: number, c: Pick<CompassoHarmonico, 'raiz' | 'tipo'>): string {
  const alvos = alvosDoCompasso(c);
  const i = alvos.notas.findIndex((n) => croma(n) === midi % 12);
  if (i >= 0) return alvos.graus[i] as string;
  const semitons = (((midi - (Note.midi(`${c.raiz}4`) ?? 0)) % 12) + 12) % 12;
  // Grafia usual para notas de fora: b2, 2, b3, 3, 4, #4, 5, b6, 6, b7, 7.
  const NOMES = ['1P', '2m', '2M', '3m', '3M', '4P', '4A', '5P', '6m', '6M', '7m', '7M'];
  return grauDoIntervalo(NOMES[semitons] as string);
}

/** Classifica uma nota tocada em relação à forma e ao acorde da vez. */
export function registrarNota(
  midi: number,
  t: number,
  batidas: number | null,
  compassos: readonly CompassoHarmonico[],
): NotaDaJam {
  const pos = posicaoNaForma(batidas ?? 0, compassos.length);
  const c = compassos[pos.indice] as CompassoHarmonico;
  const alvos = alvosDoCompasso(c);
  return {
    midi,
    nome: nomeDoMidi(midi),
    t,
    batidas,
    indice: pos.indice,
    volta: pos.volta,
    batida: pos.batida,
    cifra: c.cifra,
    grau: grauNoAcorde(midi, c),
    doAcorde: alvos.notas.some((n) => croma(n) === midi % 12),
  };
}

export interface ResumoDaJam {
  notas: number;
  /** Fração das notas que eram do acorde da vez (0–1), ou null sem notas. */
  fracaoDoAcorde: number | null;
  /** Graus mais tocados, do mais para o menos frequente. */
  grausMaisTocados: { grau: string; vezes: number }[];
}

export function resumirJam(notas: readonly NotaDaJam[]): ResumoDaJam {
  const contagem = new Map<string, number>();
  for (const n of notas) contagem.set(n.grau, (contagem.get(n.grau) ?? 0) + 1);
  const grausMaisTocados = [...contagem.entries()]
    .map(([grau, vezes]) => ({ grau, vezes }))
    .sort((a, b) => b.vezes - a.vezes || ordemDoGrau(a.grau) - ordemDoGrau(b.grau));
  return {
    notas: notas.length,
    fracaoDoAcorde: notas.length ? notas.filter((n) => n.doAcorde).length / notas.length : null,
    grausMaisTocados,
  };
}

function ordemDoGrau(grau: string): number {
  const numero = Number(grau.replace(/[b#]/g, ''));
  return numero + (grau.startsWith('b') ? -0.5 : grau.startsWith('#') ? 0.5 : 0);
}

/**
 * A escala que fica parada no braço no modo "mapa fixo" (issue #47): a que serve para a forma
 * inteira do estilo, para que só as notas do acorde mudem de cor por cima dela.
 */
export function escalaDoMapa(estilo: IdEstilo, tom: string): Conjunto {
  const tipo =
    estilo === 'blues' ? 'pentatonica-menor' : estilo === 'rock' ? 'pentatonica-maior' : 'maior';
  return escala(tom, tipo);
}

/** Classes de altura (0–11) que os dois acordes têm em comum. */
export function notasComuns(
  a: Pick<CompassoHarmonico, 'raiz' | 'tipo'>,
  b: Pick<CompassoHarmonico, 'raiz' | 'tipo'>,
): Set<number> {
  const deB = new Set(alvosDoCompasso(b).notas.map(croma));
  return new Set(
    alvosDoCompasso(a)
      .notas.map(croma)
      .filter((c) => deB.has(c)),
  );
}

export interface AvisoDeTroca {
  /** O acorde que vem. */
  proximo: CompassoHarmonico;
  /** Tempos que faltam até a troca: 4, 3, 2, 1. */
  faltam: number;
}

/**
 * Se o compasso em que se está é o último antes de uma troca de acorde, diz qual acorde vem e
 * quantos tempos faltam. Fora disso, null.
 */
export function avisoDeTroca(
  batidas: number,
  compassos: readonly CompassoHarmonico[],
): AvisoDeTroca | null {
  const pos = posicaoNaForma(batidas, compassos.length);
  const atual = compassos[pos.indice] as CompassoHarmonico;
  const proximo = compassos[(pos.indice + 1) % compassos.length] as CompassoHarmonico;
  if (proximo.cifra === atual.cifra) return null;
  return { proximo, faltam: BATIDAS_POR_COMPASSO - Math.floor(pos.batida) };
}

/** Se o compasso `indice` é o último antes de uma troca de acorde. */
export function antesDeTroca(indice: number, compassos: readonly CompassoHarmonico[]): boolean {
  const atual = compassos[indice];
  const proximo = compassos[(indice + 1) % compassos.length];
  return atual !== undefined && proximo !== undefined && atual.cifra !== proximo.cifra;
}
