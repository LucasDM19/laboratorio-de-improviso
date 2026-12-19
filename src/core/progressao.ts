import { Note } from 'tonal';

/** Grau em algarismo romano com o tipo do acorde, ex.: "I7", "vi", "ii7", "Imaj7". */
export type Grau = string;

export interface CompassoHarmonico {
  /** 1 a N */
  numero: number;
  grau: Grau;
  /** Raiz do acorde, ex.: "D". */
  raiz: string;
  /** Tipo do acorde na cifra: "" (maior), "m", "7", "maj7", "m7". */
  tipo: string;
  /** Cifra, ex.: "D7". */
  cifra: string;
}

export interface OpcoesBlues {
  /** IV7 no 2º compasso ("quick change"). */
  quickChange?: boolean;
}

/**
 * Degraus para aprender a acompanhar as trocas de acorde (issue #47): antes da forma completa,
 * um acorde só e depois dois acordes com 4 compassos cada, tirados da própria forma do estilo.
 */
export type IdDegrau = 'um-acorde' | 'dois-acordes' | 'completa';

export const DEGRAUS: Record<IdDegrau, { nome: string; descricao: string }> = {
  'um-acorde': {
    nome: 'Um acorde só',
    descricao: 'O primeiro acorde da forma, sem trocas: para achar as notas dele com calma.',
  },
  'dois-acordes': {
    nome: 'Dois acordes',
    descricao: 'Os dois primeiros acordes da forma, 4 compassos cada: uma troca bem espaçada.',
  },
  completa: { nome: 'Forma completa', descricao: 'A progressão inteira do estilo.' },
};

export interface OpcoesProgressao extends OpcoesBlues {
  degrau?: IdDegrau;
}

/** Compassos de cada acorde nos degraus de treino. */
export const COMPASSOS_POR_ACORDE_NO_DEGRAU = 4;

export type IdEstilo = 'blues' | 'rock' | 'bossa';

interface GrauDaForma {
  grau: Grau;
  /** Intervalo da raiz do acorde a partir do tom. */
  intervalo: string;
  tipo: string;
}

export interface Estilo {
  id: IdEstilo;
  nome: string;
  descricao: string;
  /** Colcheias com balanço (shuffle) por padrão. */
  shuffle: boolean;
  bpm: number;
  forma: readonly GrauDaForma[];
}

const g = (grau: Grau, intervalo: string, tipo: string): GrauDaForma => ({ grau, intervalo, tipo });
const I7 = g('I7', '1P', '7');
const IV7 = g('IV7', '4P', '7');
const V7 = g('V7', '5P', '7');

/** Estilos de base (issue #36). A forma é dado: mudar uma progressão não exige mexer no motor. */
export const ESTILOS: Record<IdEstilo, Estilo> = {
  blues: {
    id: 'blues',
    nome: 'Blues',
    descricao: '12 compassos com shuffle: I7, IV7 e V7.',
    shuffle: true,
    bpm: 90,
    // Forma mais comum: I I I I | IV IV I I | V IV I V (o último V é o turnaround).
    forma: [I7, I7, I7, I7, IV7, IV7, I7, I7, V7, IV7, I7, V7],
  },
  rock: {
    id: 'rock',
    nome: 'Rock/pop',
    descricao: 'I, V, vi e IV com colcheias retas, a progressão de mil músicas pop.',
    shuffle: false,
    bpm: 110,
    forma: [
      g('I', '1P', ''),
      g('V', '5P', ''),
      g('vi', '6M', 'm'),
      g('IV', '4P', ''),
      g('I', '1P', ''),
      g('V', '5P', ''),
      g('vi', '6M', 'm'),
      g('IV', '4P', ''),
    ],
  },
  bossa: {
    id: 'bossa',
    nome: 'Bossa nova',
    descricao: 'Imaj7, ii–V e o VI7 que puxa de volta, com aro e chocalho.',
    shuffle: false,
    bpm: 130,
    forma: [
      g('Imaj7', '1P', 'maj7'),
      g('Imaj7', '1P', 'maj7'),
      g('ii7', '2M', 'm7'),
      g('V7', '5P', '7'),
      g('iii7', '3M', 'm7'),
      g('VI7', '6M', '7'),
      g('ii7', '2M', 'm7'),
      g('V7', '5P', '7'),
    ],
  },
};

/** Tônicas oferecidas, com a grafia mais comum em cifra popular. */
export const TONS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const PREFERIDAS: Record<string, string> = {
  'A#': 'Bb',
  'D#': 'Eb',
  'G#': 'Ab',
  Gb: 'F#',
  Cb: 'B',
  'E#': 'F',
  'B#': 'C',
};

function raizDoIntervalo(tom: string, intervalo: string): string {
  const raiz = Note.simplify(Note.transpose(tom, intervalo));
  return PREFERIDAS[raiz] ?? raiz;
}

function classeDoTom(tom: string): string {
  const classe = Note.pitchClass(tom);
  if (classe === '') throw new Error(`Tom inválido: ${tom}`);
  return classe;
}

function montar(classe: string, forma: readonly GrauDaForma[]): CompassoHarmonico[] {
  return forma.map(({ grau, intervalo, tipo }, i) => {
    const raiz = raizDoIntervalo(classe, intervalo);
    return { numero: i + 1, grau, raiz, tipo, cifra: `${raiz}${tipo}` };
  });
}

/** Progressão de um estilo em qualquer tom. */
export function progressaoDoEstilo(
  estilo: IdEstilo,
  tom: string,
  opcoes: OpcoesProgressao = {},
): CompassoHarmonico[] {
  const classe = classeDoTom(tom);
  const forma = [...ESTILOS[estilo].forma];
  if (estilo === 'blues' && opcoes.quickChange) forma[1] = IV7;
  return montar(classe, formaDoDegrau(forma, opcoes.degrau ?? 'completa'));
}

function formaDoDegrau(forma: readonly GrauDaForma[], degrau: IdDegrau): GrauDaForma[] {
  if (degrau === 'completa') return [...forma];
  const distintos: GrauDaForma[] = [];
  for (const g of forma) if (!distintos.some((d) => d.grau === g.grau)) distintos.push(g);
  const usados = distintos.slice(0, degrau === 'um-acorde' ? 1 : 2);
  return usados.flatMap((g) => Array.from({ length: COMPASSOS_POR_ACORDE_NO_DEGRAU }, () => g));
}

/** Blues de 12 compassos com acordes dominantes em qualquer tom. */
export function blues12(tom: string, opcoes: OpcoesBlues = {}): CompassoHarmonico[] {
  return progressaoDoEstilo('blues', tom, opcoes);
}
