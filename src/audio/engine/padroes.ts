import { Chord, Note } from 'tonal';
import type { IdEstilo } from '../../core';

/**
 * Padrões das bases por colcheia (8 passos por compasso 4/4), um por estilo (issue #36).
 * Puro: devolve o que tocar em cada passo; o motor de áudio só executa.
 */

export const PASSOS_POR_COMPASSO = 8;

export interface EventosDoPasso {
  bumbo: boolean;
  caixa: boolean;
  /** Nota fantasma da caixa (bem fraca), que dá o balanço antes do tempo 1. */
  fantasma: boolean;
  /** Aro da caixa (cross-stick), a "clave" da bossa. */
  aro: boolean;
  /** Intensidade do chimbal (0–1); 0 = não toca. */
  chimbal: number;
  /** Intensidade do chocalho (0–1); 0 = não toca. */
  chocalho: number;
  /** Nota do baixo, ex.: "A1", ou null para não tocar. */
  baixo: string | null;
  /** Notas do acorde a tocar neste passo, ou vazio. */
  acorde: string[];
}

/** O acorde do compasso: raiz e tipo como na cifra ("", "m", "7", "maj7", "m7"). */
export interface AcordeDoCompasso {
  raiz: string;
  tipo: string;
}

const NADA: EventosDoPasso = {
  bumbo: false,
  caixa: false,
  fantasma: false,
  aro: false,
  chimbal: 0,
  chocalho: 0,
  baixo: null,
  acorde: [],
};

// Boogie clássico: 1, 3, 5, 6, b7, 6, 5, 3 (uma nota por colcheia). Em acorde menor, b3.
const BOOGIE = ['1P', '3M', '5P', '6M', '7m', '6M', '5P', '3M'] as const;

/** Leva as notas para a região média (Mi3 a Ré5), onde soam bem junto com a guitarra. */
function regiaoMedia(notas: string[]): string[] {
  return notas.map((n) => {
    const midi = Note.midi(n) ?? 0;
    const oitava = Note.octave(n) ?? 3;
    if (midi > 74) return `${Note.pitchClass(n)}${oitava - 1}`;
    if (midi < 52) return `${Note.pitchClass(n)}${oitava + 1}`;
    return n;
  });
}

/** Voicing do dominante na região média: 3ª e 7ª embaixo, 9ª em cima (soa bem com guitarra). */
export function voicingDominante(raiz: string): string[] {
  if (Note.get(raiz).empty) throw new Error(`Acorde inválido: ${raiz}9`);
  return regiaoMedia(['3M', '7m', '9M'].map((i) => Note.simplify(Note.transpose(`${raiz}3`, i))));
}

/**
 * Voicing de qualquer acorde na região média. Tétrades sem a fundamental (o baixo já toca),
 * tríades completas; o dominante ganha a 9ª, como no blues.
 */
export function voicing({ raiz, tipo }: AcordeDoCompasso): string[] {
  if (tipo === '7') return voicingDominante(raiz);
  const acorde = Chord.get(`${raiz}${tipo}`);
  if (acorde.empty || Note.get(raiz).empty) throw new Error(`Acorde inválido: ${raiz}${tipo}`);
  const intervalos = acorde.intervals.length >= 4 ? acorde.intervals.slice(1) : acorde.intervals;
  const notas = intervalos.map((i) => Note.simplify(Note.transpose(`${raiz}3`, i)));
  return regiaoMedia(notas).sort((a, b) => (Note.midi(a) ?? 0) - (Note.midi(b) ?? 0));
}

const ehMenor = (tipo: string) => tipo.startsWith('m') && !tipo.startsWith('maj');
const nota = (raiz: string, oitava: number, intervalo: string) =>
  Note.simplify(Note.transpose(`${raiz}${oitava}`, intervalo));

function blues(p: number, acorde: AcordeDoCompasso): EventosDoPasso {
  const intervalo = BOOGIE[p] === '3M' && ehMenor(acorde.tipo) ? '3m' : (BOOGIE[p] as string);
  return {
    ...NADA,
    bumbo: p === 0 || p === 4,
    caixa: p === 2 || p === 6,
    fantasma: p === 7,
    chimbal: p % 2 === 0 ? 0.8 : 0.45,
    baixo: nota(acorde.raiz, 1, intervalo),
    acorde: p === 2 || p === 6 ? voicing(acorde) : [],
  };
}

// Rock/pop: bumbo no 1, no "e" do 2 e no 3; acordes em 3+3+2 (o balanço do pop).
function rock(p: number, acorde: AcordeDoCompasso): EventosDoPasso {
  return {
    ...NADA,
    bumbo: p === 0 || p === 3 || p === 4,
    caixa: p === 2 || p === 6,
    chimbal: p % 2 === 0 ? 0.75 : 0.5,
    // Colcheias na fundamental, com a 5ª no fim do compasso puxando o próximo.
    baixo: nota(acorde.raiz, 2, p === 7 ? '5P' : '1P'),
    acorde: p === 0 || p === 3 || p === 6 ? voicing(acorde) : [],
  };
}

// Bossa: baixo em 1 e 3 com antecipação, aro em clave de 2 compassos, chocalho em colcheias.
const ARO_BOSSA = [
  [0, 3, 6],
  [2, 4],
] as const;
const ACORDE_BOSSA = [
  [0, 3, 6],
  [1, 4],
] as const;

function bossa(p: number, acorde: AcordeDoCompasso, compasso: number): EventosDoPasso {
  const metade = compasso % 2;
  const baixo = p === 0 ? '1P' : p === 3 || p === 4 ? '5P' : null;
  return {
    ...NADA,
    bumbo: p === 0 || p === 3 || p === 4 || p === 7,
    aro: (ARO_BOSSA[metade] as readonly number[]).includes(p),
    chocalho: p % 2 === 0 ? 0.7 : 0.4,
    baixo: baixo ? nota(acorde.raiz, 2, baixo) : null,
    acorde: (ACORDE_BOSSA[metade] as readonly number[]).includes(p) ? voicing(acorde) : [],
  };
}

/**
 * O que tocar no passo `passo` (contado desde o início da base) sobre `acorde`.
 * Aceita uma raiz solta ("A") como atalho de um acorde dominante, como no blues.
 */
export function eventosDoPasso(
  passo: number,
  acorde: AcordeDoCompasso | string,
  estilo: IdEstilo = 'blues',
): EventosDoPasso {
  const a = typeof acorde === 'string' ? { raiz: acorde, tipo: '7' } : acorde;
  const total = PASSOS_POR_COMPASSO * 2;
  const passoNoCiclo = ((passo % total) + total) % total;
  const p = passoNoCiclo % PASSOS_POR_COMPASSO;
  const compasso = Math.floor(passoNoCiclo / PASSOS_POR_COMPASSO);
  if (estilo === 'rock') return rock(p, a);
  if (estilo === 'bossa') return bossa(p, a, compasso);
  return blues(p, a);
}
