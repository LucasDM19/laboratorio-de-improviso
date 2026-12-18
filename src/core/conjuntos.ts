import { Chord, Note, Scale } from 'tonal';

/**
 * Escalas e acordes com nomes em português e graus no formato usado por guitarristas
 * (1, b3, 4, 5, b7...). A grafia das notas segue a escala/acorde (ex.: Mi♭ na blues de Lá).
 */

export interface Conjunto {
  /** Nome legível, ex.: "Lá pentatônica menor" ou "Am7". */
  nome: string;
  tonica: string;
  /** Classes de altura na grafia do conjunto, ex.: ["A", "C", "D", "E", "G"]. */
  notas: string[];
  /** Intervalos a partir da tônica no padrão tonal, ex.: ["1P", "3m", ...]. */
  intervalos: string[];
  /** Graus para exibir, ex.: ["1", "b3", "4", "5", "b7"]. */
  graus: string[];
}

export const TIPOS_ESCALA = {
  maior: { nome: 'maior', tonal: 'major' },
  'menor-natural': { nome: 'menor natural', tonal: 'aeolian' },
  'pentatonica-maior': { nome: 'pentatônica maior', tonal: 'major pentatonic' },
  'pentatonica-menor': { nome: 'pentatônica menor', tonal: 'minor pentatonic' },
  blues: { nome: 'blues', tonal: 'minor blues' },
  jonio: { nome: 'jônio', tonal: 'ionian' },
  dorico: { nome: 'dórico', tonal: 'dorian' },
  frigio: { nome: 'frígio', tonal: 'phrygian' },
  lidio: { nome: 'lídio', tonal: 'lydian' },
  mixolidio: { nome: 'mixolídio', tonal: 'mixolydian' },
  eolio: { nome: 'eólio', tonal: 'aeolian' },
  locrio: { nome: 'lócrio', tonal: 'locrian' },
  'menor-harmonica': { nome: 'menor harmônica', tonal: 'harmonic minor' },
  'menor-melodica': { nome: 'menor melódica', tonal: 'melodic minor' },
} as const;
export type TipoEscala = keyof typeof TIPOS_ESCALA;

export const TIPOS_ACORDE = {
  maior: { sufixo: '', nome: 'maior' },
  menor: { sufixo: 'm', nome: 'menor' },
  diminuto: { sufixo: 'dim', nome: 'diminuto' },
  aumentado: { sufixo: 'aug', nome: 'aumentado' },
  '7': { sufixo: '7', nome: 'com sétima (dominante)' },
  maj7: { sufixo: 'maj7', nome: 'com sétima maior' },
  m7: { sufixo: 'm7', nome: 'menor com sétima' },
  m7b5: { sufixo: 'm7b5', nome: 'meio-diminuto' },
  dim7: { sufixo: 'dim7', nome: 'diminuto com sétima' },
} as const;
export type TipoAcorde = keyof typeof TIPOS_ACORDE;

const SOLFEJO: Record<string, string> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};

function nomeEmSolfejo(classe: string): string {
  const base = SOLFEJO[classe.charAt(0)] ?? classe;
  return base + classe.slice(1).replace(/#/g, '♯').replace(/b/g, '♭');
}

/** Converte um intervalo do tonal no grau usado por guitarristas: "3m" → "b3", "4A" → "#4". */
export function grauDoIntervalo(intervalo: string): string {
  const m = /^(-?)(\d+)([PMmAd]+)$/.exec(intervalo);
  if (!m) throw new Error(`Intervalo inválido: ${intervalo}`);
  const numero = Number(m[2]);
  const qualidade = m[3] as string;
  const simples = ((numero - 1) % 7) + 1;
  const perfeito = simples === 1 || simples === 4 || simples === 5;
  // Nonas, décimas primeiras e décimas terceiras mantêm o número composto (b9, #11, 13).
  const mostrado = numero > 8 && [2, 4, 6].includes(simples) ? numero : simples;
  if (qualidade === 'P' || qualidade === 'M') return String(mostrado);
  if (qualidade === 'm') return `b${mostrado}`;
  if (qualidade === 'd') return perfeito ? `b${mostrado}` : `bb${mostrado}`;
  if (qualidade === 'A') return `#${mostrado}`;
  throw new Error(`Qualidade não suportada: ${intervalo}`);
}

function validarTonica(tonica: string): string {
  const classe = Note.pitchClass(tonica);
  if (classe === '') throw new Error(`Tônica inválida: ${tonica}`);
  return classe;
}

export function escala(tonica: string, tipo: TipoEscala): Conjunto {
  const classe = validarTonica(tonica);
  const def = TIPOS_ESCALA[tipo];
  const s = Scale.get(`${classe} ${def.tonal}`);
  return {
    nome: `${nomeEmSolfejo(classe)} ${def.nome}`,
    tonica: classe,
    notas: s.notes,
    intervalos: s.intervals,
    graus: s.intervals.map(grauDoIntervalo),
  };
}

export function acorde(raiz: string, tipo: TipoAcorde): Conjunto {
  const classe = validarTonica(raiz);
  const def = TIPOS_ACORDE[tipo];
  const c = Chord.get(`${classe}${def.sufixo}`);
  return {
    nome: `${classe}${def.sufixo}`,
    tonica: classe,
    notas: c.notes,
    intervalos: c.intervals,
    graus: c.intervals.map(grauDoIntervalo),
  };
}
