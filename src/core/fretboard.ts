import { Note } from 'tonal';
import { nomeDoMidi } from './pitch';

/** Afinação padrão, da 6ª corda (Mi grave) para a 1ª (Mi agudo), em números MIDI. */
export const AFINACAO_PADRAO = [40, 45, 50, 55, 59, 64] as const;

export interface PosicaoNoBraco {
  /** Corda de 1 (Mi agudo) a 6 (Mi grave), como se fala ao violão. */
  corda: number;
  casa: number;
}

export function midiNaPosicao(
  { corda, casa }: PosicaoNoBraco,
  afinacao: readonly number[] = AFINACAO_PADRAO,
): number {
  const solta = afinacao[afinacao.length - corda];
  if (solta === undefined || !Number.isInteger(corda)) {
    throw new Error(`Corda inválida: ${corda}`);
  }
  if (!Number.isInteger(casa) || casa < 0 || casa > 24) {
    throw new Error(`Casa inválida: ${casa}`);
  }
  return solta + casa;
}

export function nomeNaPosicao(pos: PosicaoNoBraco, afinacao?: readonly number[]): string {
  return nomeDoMidi(midiNaPosicao(pos, afinacao));
}

export interface Regiao {
  casaMin?: number;
  casaMax?: number;
  afinacao?: readonly number[];
}

export interface PosicaoComNota extends PosicaoNoBraco {
  midi: number;
  /** Classe de altura na grafia pedida (ex.: "Eb" na blues de Lá). */
  classe: string;
}

export interface PosicaoComGrau extends PosicaoComNota {
  /** Grau em relação à tônica do conjunto, ex.: "b3". */
  grau: string;
  tonica: boolean;
}

function percorrer(
  { casaMin = 0, casaMax = 12, afinacao = AFINACAO_PADRAO }: Regiao,
  visitar: (pos: PosicaoNoBraco, midi: number) => void,
) {
  if (casaMin < 0 || casaMax > 24 || casaMin > casaMax) {
    throw new Error(`Região inválida: casas ${casaMin} a ${casaMax}`);
  }
  for (let corda = 1; corda <= afinacao.length; corda++) {
    for (let casa = casaMin; casa <= casaMax; casa++) {
      visitar({ corda, casa }, midiNaPosicao({ corda, casa }, afinacao));
    }
  }
}

const croma = (classe: string) => {
  const c = Note.chroma(classe);
  if (c === undefined || !Number.isInteger(c)) throw new Error(`Nota inválida: ${classe}`);
  return c;
};

/** Todas as posições de uma nota (qualquer oitava) numa região do braço. */
export function posicoesDaClasse(classe: string, regiao: Regiao = {}): PosicaoComNota[] {
  const alvo = croma(classe);
  const nome = Note.pitchClass(classe);
  const res: PosicaoComNota[] = [];
  percorrer(regiao, (pos, midi) => {
    if (midi % 12 === alvo) res.push({ ...pos, midi, classe: nome });
  });
  return res;
}

/**
 * Posições das notas de uma escala ou acorde numa região, com o grau de cada uma.
 * Recebe as notas e graus na mesma ordem (como em `escala()` e `acorde()`).
 */
export function posicoesDoConjunto(
  conjunto: { notas: readonly string[]; graus: readonly string[] },
  regiao: Regiao = {},
): PosicaoComGrau[] {
  const porCroma = new Map<number, { classe: string; grau: string; tonica: boolean }>();
  conjunto.notas.forEach((n, i) => {
    porCroma.set(croma(n), { classe: n, grau: conjunto.graus[i] ?? '?', tonica: i === 0 });
  });
  const res: PosicaoComGrau[] = [];
  percorrer(regiao, (pos, midi) => {
    const info = porCroma.get(midi % 12);
    if (info) res.push({ ...pos, midi, ...info });
  });
  return res;
}
