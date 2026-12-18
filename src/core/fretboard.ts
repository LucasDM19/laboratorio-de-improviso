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
