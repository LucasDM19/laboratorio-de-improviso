/** Conversões entre frequência, número MIDI e nome de nota (sistema temperado). */

const NOMES_SUSTENIDO = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const SOLFEJO: Record<string, string> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};

export interface NotaDetectada {
  /** Número MIDI da nota temperada mais próxima (Lá 440 = 69). */
  midi: number;
  /** Nome em cifra com oitava científica, ex.: "A2", "C#4". */
  nome: string;
  /** Classe de altura em cifra, ex.: "C#". */
  classe: string;
  /** Nome em solfejo, ex.: "Dó♯". */
  solfejo: string;
  oitava: number;
  /** Desvio em cents em relação à nota temperada (−50 a +50). */
  cents: number;
}

export function midiParaFrequencia(midi: number, la4 = 440): number {
  return la4 * 2 ** ((midi - 69) / 12);
}

/** Nome em cifra (com sustenidos) de um número MIDI, ex.: 40 → "E2". */
export function nomeDoMidi(midi: number): string {
  const classe = NOMES_SUSTENIDO[((midi % 12) + 12) % 12] as string;
  return `${classe}${Math.floor(midi / 12) - 1}`;
}

export function solfejoDaClasse(classe: string): string {
  const letra = classe.charAt(0);
  const base = SOLFEJO[letra];
  if (base === undefined) throw new Error(`Classe de altura inválida: ${classe}`);
  return base + classe.slice(1).replace('#', '♯').replace('b', '♭');
}

/** Converte uma frequência em Hz para a nota temperada mais próxima e o desvio em cents. */
export function frequenciaParaNota(frequencia: number, la4 = 440): NotaDetectada {
  if (!(frequencia > 0) || !Number.isFinite(frequencia)) {
    throw new Error(`Frequência inválida: ${frequencia}`);
  }
  const midiExato = 69 + 12 * Math.log2(frequencia / la4);
  const midi = Math.round(midiExato);
  const cents = Math.round((midiExato - midi) * 100);
  const classe = NOMES_SUSTENIDO[((midi % 12) + 12) % 12] as string;
  const oitava = Math.floor(midi / 12) - 1;
  return {
    midi,
    nome: `${classe}${oitava}`,
    classe,
    solfejo: solfejoDaClasse(classe),
    oitava,
    cents,
  };
}
