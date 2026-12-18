import { Interval, Note } from 'tonal';

const QUALIDADE: Record<string, string> = {
  P: 'justa',
  M: 'maior',
  m: 'menor',
  A: 'aumentada',
  d: 'diminuta',
};

export interface IntervaloInfo {
  /** Nome curto no padrão do tonal, ex.: "3M". */
  simbolo: string;
  /** Nome em português, ex.: "3ª maior". */
  nomePt: string;
  /** Distância em semitons (0–11 para intervalos simples ascendentes). */
  semitons: number;
}

/**
 * Intervalo ascendente simples (dentro de uma oitava) entre duas classes de altura.
 * Respeita a grafia: Lá→Dó# é 3ª maior, Lá→Ré♭ é 4ª diminuta.
 */
export function intervalBetween(de: string, para: string): IntervaloInfo {
  if (Note.get(de).empty || Note.get(para).empty) {
    throw new Error(`Nota inválida: ${de} → ${para}`);
  }
  const bruto = Interval.distance(Note.pitchClass(de), Note.pitchClass(para));
  // Entre classes de altura o tonal sempre mede para cima, então o intervalo já é ascendente.
  const ascendente = Interval.get(Interval.simplify(bruto));
  const numero = ascendente.num;
  const qualidade = QUALIDADE[ascendente.q];
  if (qualidade === undefined) throw new Error(`Qualidade não suportada: ${ascendente.q}`);
  return {
    simbolo: `${numero}${ascendente.q}`,
    nomePt: `${numero}ª ${qualidade}`,
    semitons: ((ascendente.semitones % 12) + 12) % 12,
  };
}
