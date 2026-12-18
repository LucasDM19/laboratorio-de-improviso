import { Note } from 'tonal';

export type Grau = 'I7' | 'IV7' | 'V7';

export interface CompassoHarmonico {
  /** 1 a 12 */
  numero: number;
  grau: Grau;
  /** Raiz do acorde, ex.: "D". */
  raiz: string;
  /** Cifra, ex.: "D7". */
  cifra: string;
}

export interface OpcoesBlues {
  /** IV7 no 2º compasso ("quick change"). */
  quickChange?: boolean;
}

const INTERVALO: Record<Grau, string> = { I7: '1P', IV7: '4P', V7: '5P' };

// Forma mais comum: I I I I | IV IV I I | V IV I V (o último V é o turnaround).
const FORMA_PADRAO: readonly Grau[] = [
  'I7',
  'I7',
  'I7',
  'I7',
  'IV7',
  'IV7',
  'I7',
  'I7',
  'V7',
  'IV7',
  'I7',
  'V7',
];

function raizDoGrau(tom: string, grau: Grau): string {
  const raiz = Note.simplify(Note.transpose(tom, INTERVALO[grau]));
  // Prefere a grafia mais usada em cifra popular (Bb em vez de A#, F# em vez de Gb).
  const preferidas: Record<string, string> = {
    'A#': 'Bb',
    'D#': 'Eb',
    'G#': 'Ab',
    Gb: 'F#',
    Cb: 'B',
  };
  return preferidas[raiz] ?? raiz;
}

/** Blues de 12 compassos com acordes dominantes em qualquer tom. */
export function blues12(tom: string, opcoes: OpcoesBlues = {}): CompassoHarmonico[] {
  const classe = Note.pitchClass(tom);
  if (classe === '') throw new Error(`Tom inválido: ${tom}`);
  return FORMA_PADRAO.map((g, i) => {
    const grau: Grau = i === 1 && opcoes.quickChange ? 'IV7' : g;
    const raiz = raizDoGrau(classe, grau);
    return { numero: i + 1, grau, raiz, cifra: `${raiz}7` };
  });
}
