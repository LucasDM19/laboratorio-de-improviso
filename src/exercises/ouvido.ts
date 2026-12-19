import { Interval } from 'tonal';
import { acorde, nomeDoMidi, solfejoDaClasse, TIPOS_ACORDE, type TipoAcorde } from '../core';
import { criarAleatorio, escolherPonderado, inteiroEntre } from './aleatorio';
import { nomeDoIntervalo } from './braco';

/**
 * Treino de ouvido (issue #24): reconhecer intervalos e a qualidade de acordes.
 * Puro e determinístico; o áudio só toca as notas que `notasDaPergunta` devolve.
 */

export type TipoOuvido = 'intervalo-melodico' | 'intervalo-harmonico' | 'triades' | 'tetrades';

export type PerguntaOuvido =
  | {
      tipo: 'intervalo-melodico' | 'intervalo-harmonico';
      grave: number;
      /** Intervalo certo, no padrão do tonal ("3M"). */
      resposta: string;
      opcoes: string[];
    }
  | { tipo: 'triades' | 'tetrades'; raiz: number; resposta: TipoAcorde; opcoes: TipoAcorde[] };

export type PerguntaAcorde = Extract<PerguntaOuvido, { tipo: 'triades' | 'tetrades' }>;
export type PerguntaIntervalo = Exclude<PerguntaOuvido, PerguntaAcorde>;

export function ehAcorde(p: PerguntaOuvido): p is PerguntaAcorde {
  return p.tipo === 'triades' || p.tipo === 'tetrades';
}

/** Intervalos por nível: começa pelos mais distintos e vai acrescentando os parecidos. */
export const INTERVALOS_POR_NIVEL: Record<1 | 2 | 3, string[]> = {
  1: ['3m', '3M', '5P', '8P'],
  2: ['3m', '3M', '4P', '5P', '6m', '6M', '8P'],
  3: ['2m', '2M', '3m', '3M', '4P', '4A', '5P', '6m', '6M', '7m', '7M', '8P'],
};
export type NivelOuvido = keyof typeof INTERVALOS_POR_NIVEL;

const ACORDES: Record<'triades' | 'tetrades', TipoAcorde[]> = {
  triades: ['maior', 'menor', 'diminuto', 'aumentado'],
  tetrades: ['7', 'maj7', 'm7', 'm7b5'],
};

/** Como reconhecer cada intervalo: caráter do som e uma música conhecida que começa com ele. */
const DICA_INTERVALO: Record<string, string> = {
  '2m': 'soa colado e tenso, como o tema de Tubarão',
  '2M': 'é um passo de escala, como "Parabéns a você" (pa-ra-BÉNS)',
  '3m': 'soa mais escuro e triste, como o começo de "Greensleeves"',
  '3M': 'soa aberto e alegre, como o começo de "Oh! When the Saints"',
  '4P': 'soa como um chamado, como a "Marcha nupcial" (lá vem a noiva)',
  '4A': 'é o trítono: instável, como a abertura de "Os Simpsons"',
  '5P': 'soa estável e oco, como um power chord ou o tema de "Star Wars"',
  '6m': 'soa melancólico e largo, um semitom acima da 5ª justa',
  '6M': 'soa largo e doce, como "My Bonnie" (my BON-nie)',
  '7m': 'pede para resolver: é a 7ª do acorde de blues',
  '7M': 'fica a um semitom da oitava: tenso e brilhante',
  '8P': 'é a mesma nota mais aguda, como em "Somewhere Over the Rainbow" (SOME-WHERE)',
};

const DICA_ACORDE: Record<TipoAcorde, string> = {
  maior: 'alegre e estável (3ª maior + 3ª menor)',
  menor: 'triste e estável (3ª menor + 3ª maior)',
  diminuto: 'apertado e tenso (duas 3ªs menores)',
  aumentado: 'suspenso, de sonho, sem lugar para pousar (duas 3ªs maiores)',
  '7': 'maior com tempero de blues, pede para ir para outro acorde (3ª maior e 7ª menor)',
  maj7: 'maior suave e sofisticado, som de bossa nova (3ª maior e 7ª maior)',
  m7: 'menor macio, som de soul e jazz (3ª menor e 7ª menor)',
  m7b5: 'menor tenso, com a 5ª diminuta; aparece no ii de uma tonalidade menor',
  dim7: 'muito tenso e simétrico (três 3ªs menores)',
};

export function nomeDaResposta(p: PerguntaOuvido, resposta: string): string {
  if (ehAcorde(p)) {
    return `acorde ${TIPOS_ACORDE[resposta as TipoAcorde].nome}`;
  }
  return resposta === '4A' ? 'trítono' : nomeDoIntervalo(resposta);
}

/** Perguntas com seed. A nota mais grave fica entre Dó3 e Mi4 (região confortável no piano). */
export function gerarPerguntasOuvido(
  tipo: TipoOuvido,
  quantidade: number,
  seed: number,
  nivel: NivelOuvido = 1,
  /** Peso de cada resposta na revisão espaçada; padrão: todas iguais. */
  ponderar?: (item: string) => number,
): PerguntaOuvido[] {
  const aleatorio = criarAleatorio(seed);
  return Array.from({ length: quantidade }, (): PerguntaOuvido => {
    if (tipo === 'triades' || tipo === 'tetrades') {
      const opcoes = ACORDES[tipo];
      return {
        tipo,
        raiz: inteiroEntre(aleatorio, 48, 60),
        resposta: escolherPonderado(aleatorio, opcoes, ponderar),
        opcoes,
      };
    }
    const opcoes = INTERVALOS_POR_NIVEL[nivel];
    return {
      tipo,
      grave: inteiroEntre(aleatorio, 48, 64),
      resposta: escolherPonderado(aleatorio, opcoes, ponderar),
      opcoes,
    };
  });
}

/** Notas MIDI a tocar, da mais grave para a mais aguda. */
export function notasDaPergunta(p: PerguntaOuvido): number[] {
  if (ehAcorde(p)) {
    const c = acorde('C', p.resposta);
    return c.intervalos.map((i) => p.raiz + (Interval.semitones(i) ?? 0));
  }
  return [p.grave, p.grave + (Interval.semitones(p.resposta) ?? 0)];
}

export interface AvaliacaoOuvido {
  acerto: boolean;
  explicacao: string;
}

export function avaliarOuvido(p: PerguntaOuvido, resposta: string): AvaliacaoOuvido {
  const certa = nomeDaResposta(p, p.resposta);
  const acordes = ehAcorde(p);
  const dica = acordes ? DICA_ACORDE[p.resposta as TipoAcorde] : DICA_INTERVALO[p.resposta];
  if (resposta === p.resposta) {
    return { acerto: true, explicacao: `Isso, ${certa}! Ele ${acordes ? 'soa ' : ''}${dica}.` };
  }
  const dada = nomeDaResposta(p, resposta);
  if (acordes) {
    return {
      acerto: false,
      explicacao: `Você respondeu ${dada}, mas era ${certa}: soa ${dica}.`,
    };
  }
  const semitons = (i: string) => Interval.semitones(i) ?? 0;
  const diferenca = semitons(resposta) - semitons(p.resposta);
  const comparacao =
    diferenca > 0
      ? `Você ouviu mais largo do que era (${Math.abs(diferenca)} ${Math.abs(diferenca) === 1 ? 'semitom' : 'semitons'} a mais).`
      : `Você ouviu mais estreito do que era (${Math.abs(diferenca)} ${Math.abs(diferenca) === 1 ? 'semitom' : 'semitons'} a menos).`;
  return {
    acerto: false,
    explicacao: `Você respondeu ${dada}, mas era ${certa}: ${dica}. ${comparacao}`,
  };
}

/**
 * Resposta tocando a nota de cima na guitarra (intervalo melódico ou harmônico): converte a
 * nota tocada (qualquer oitava) no intervalo a partir da nota grave. Devolve `null` se a nota
 * não corresponde a nenhuma opção (vira dica, não erro).
 */
export function respostaPorNotaTocada(p: PerguntaOuvido, midi: number): string | null {
  if (ehAcorde(p)) return null;
  const distancia = (((midi - p.grave) % 12) + 12) % 12;
  return (
    p.opcoes.find((i) => {
      const s = Interval.semitones(i) ?? 0;
      return s % 12 === distancia;
    }) ?? null
  );
}

/** Nome da nota grave, para orientar quem responde tocando. */
export function notaDePartida(p: PerguntaOuvido): string {
  const midi = ehAcorde(p) ? p.raiz : p.grave;
  const nome = nomeDoMidi(midi);
  return `${solfejoDaClasse(nome.replace(/-?\d+$/, ''))} (${nome})`;
}
