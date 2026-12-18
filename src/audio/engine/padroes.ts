import { Note } from 'tonal';

/**
 * Padrões da base de blues por colcheia (8 passos por compasso 4/4).
 * Puro: devolve o que tocar em cada passo; o motor de áudio só executa.
 */

export const PASSOS_POR_COMPASSO = 8;

export interface EventosDoPasso {
  bumbo: boolean;
  caixa: boolean;
  /** Nota fantasma da caixa (bem fraca), que dá o balanço antes do tempo 1. */
  fantasma: boolean;
  /** Intensidade do chimbal (0–1); tempos mais fortes que contratempos. */
  chimbal: number;
  /** Nota do baixo, ex.: "A1". */
  baixo: string;
  /** Notas do acorde a tocar neste passo, ou vazio. */
  acorde: string[];
}

// Boogie clássico: 1, 3, 5, 6, b7, 6, 5, 3 (uma nota por colcheia).
const BOOGIE = ['1P', '3M', '5P', '6M', '7m', '6M', '5P', '3M'] as const;

/** Voicing do dominante na região média: 3ª e 7ª embaixo, 9ª em cima (soa bem com guitarra). */
export function voicingDominante(raiz: string): string[] {
  if (Note.get(raiz).empty) throw new Error(`Acorde inválido: ${raiz}9`);
  const base = ['3M', '7m', '9M'].map((i) => Note.simplify(Note.transpose(`${raiz}3`, i)));
  // Mantém o voicing entre Mi3 e Ré5, aproximadamente.
  return base.map((n) => {
    const midi = Note.midi(n) ?? 0;
    const oitava = Note.octave(n) ?? 3;
    if (midi > 74) return `${Note.pitchClass(n)}${oitava - 1}`;
    if (midi < 52) return `${Note.pitchClass(n)}${oitava + 1}`;
    return n;
  });
}

export function eventosDoPasso(passo: number, raiz: string): EventosDoPasso {
  const p = ((passo % PASSOS_POR_COMPASSO) + PASSOS_POR_COMPASSO) % PASSOS_POR_COMPASSO;
  const intervalo = BOOGIE[p] as string;
  return {
    bumbo: p === 0 || p === 4,
    caixa: p === 2 || p === 6,
    fantasma: p === 7,
    chimbal: p % 2 === 0 ? 0.8 : 0.45,
    baixo: Note.simplify(Note.transpose(`${raiz}1`, intervalo)),
    acorde: p === 2 || p === 6 ? voicingDominante(raiz) : [],
  };
}
