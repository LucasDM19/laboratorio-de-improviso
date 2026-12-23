import { Interval, Note } from 'tonal';
import {
  acorde,
  midiNaPosicao,
  nomeDoMidi,
  type PosicaoNoBraco,
  posicoesDaClasse,
  solfejoDaClasse,
  type TipoAcorde,
} from '../core';
import { criarAleatorio, escolherPonderado, inteiroEntre } from './aleatorio';

/**
 * Exercícios do módulo Braço (issue #17): o app pede, a pessoa toca (no instrumento ou
 * clicando no braço) e recebe uma explicação do erro em termos de casas e intervalos.
 * Puro e determinístico: o mesmo seed gera as mesmas perguntas.
 */

export type TipoExercicio = 'nota' | 'intervalo' | 'arpejo';

export interface RegiaoExercicio {
  casaMin: number;
  casaMax: number;
}

export type Pergunta =
  | { tipo: 'nota'; classe: string; regiao: RegiaoExercicio; enunciado: string }
  | {
      tipo: 'intervalo';
      origem: PosicaoNoBraco;
      midiOrigem: number;
      /** Intervalo no padrão do tonal, ex.: "3M". */
      intervalo: string;
      midiAlvo: number;
      regiao: RegiaoExercicio;
      enunciado: string;
    }
  | {
      tipo: 'arpejo';
      raiz: string;
      tipoAcorde: TipoAcorde;
      cifra: string;
      /** Notas na ordem em que devem ser tocadas (1, 3, 5, 7). */
      notas: string[];
      graus: string[];
      regiao: RegiaoExercicio;
      enunciado: string;
    };

export interface Avaliacao {
  acerto: boolean;
  /** Frase curta para mostrar à pessoa (acerto ou explicação do erro). */
  explicacao: string;
}

const CLASSES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const INTERVALOS = ['2m', '2M', '3m', '3M', '4P', '5P', '6m', '6M', '7m', '7M', '8P'];
const ACORDES: TipoAcorde[] = ['maior', 'menor', '7', 'm7', 'maj7'];

const NOME_POR_SEMITONS = [
  'uníssono',
  '2ª menor',
  '2ª maior',
  '3ª menor',
  '3ª maior',
  '4ª justa',
  'trítono',
  '5ª justa',
  '6ª menor',
  '6ª maior',
  '7ª menor',
  '7ª maior',
  'oitava',
];

/** Nome em português de um intervalo do tonal, ex.: "3M" → "3ª maior". */
export function nomeDoIntervalo(intervalo: string): string {
  const semitons = Interval.semitones(intervalo);
  const nome = semitons === undefined ? undefined : NOME_POR_SEMITONS[semitons];
  if (nome === undefined) throw new Error(`Intervalo não suportado: ${intervalo}`);
  return nome;
}

function solfejoDoMidi(midi: number) {
  return solfejoDaClasse(nomeDoMidi(midi).replace(/-?\d+$/, ''));
}

function casas(n: number) {
  return `${n} ${n === 1 ? 'casa' : 'casas'}`;
}

/** Diferença em semitons para a classe mais próxima, de −6 a +5 (negativo = mais grave). */
function distanciaParaClasse(midi: number, croma: number) {
  const d = (((croma - midi) % 12) + 12) % 12;
  return d > 6 ? d - 12 : d;
}

function direcao(semitons: number) {
  return semitons > 0
    ? `${casas(semitons)} acima (para o lado do corpo)`
    : `${casas(-semitons)} abaixo (para o lado da cabeça)`;
}

/** Posições de uma nota exata (com oitava) numa região. */
export function posicoesDoMidi(midi: number, regiao: RegiaoExercicio): PosicaoNoBraco[] {
  return posicoesDaClasse(nomeDoMidi(midi).replace(/-?\d+$/, ''), regiao)
    .filter((p) => p.midi === midi)
    .map(({ corda, casa }) => ({ corda, casa }));
}

/** Cifras de um conjunto de tipos de acorde em todas as raízes (os itens de revisão do arpejo). */
export function cifrasDosTipos(tipos: readonly TipoAcorde[]): Set<string> {
  return new Set(CLASSES.flatMap((r) => tipos.map((t) => acorde(r, t).nome)));
}

/** Peso de cada item na revisão espaçada (classe, intervalo ou cifra); padrão: todos iguais. */
export type Ponderador = (item: string) => number;

function gerarUma(
  tipo: TipoExercicio,
  aleatorio: () => number,
  regiao: RegiaoExercicio,
  ponderar: Ponderador | undefined,
  acordes: readonly TipoAcorde[],
): Pergunta {
  if (tipo === 'nota') {
    const classe = escolherPonderado(aleatorio, CLASSES, ponderar);
    return {
      tipo,
      classe,
      regiao,
      enunciado: `Toque um ${solfejoDaClasse(classe)} (${classe}) entre as casas ${regiao.casaMin} e ${regiao.casaMax}, em qualquer corda.`,
    };
  }
  if (tipo === 'intervalo') {
    // Sorteia até achar um alvo que caiba na região (quase sempre na primeira tentativa).
    for (;;) {
      const origem = {
        corda: inteiroEntre(aleatorio, 2, 6),
        casa: inteiroEntre(aleatorio, regiao.casaMin, regiao.casaMax),
      };
      const intervalo = escolherPonderado(aleatorio, INTERVALOS, ponderar);
      const midiOrigem = midiNaPosicao(origem);
      const midiAlvo = midiOrigem + (Interval.semitones(intervalo) ?? 0);
      if (posicoesDoMidi(midiAlvo, regiao).length === 0) continue;
      return {
        tipo,
        origem,
        midiOrigem,
        intervalo,
        midiAlvo,
        regiao,
        enunciado: `A partir da casa marcada (${solfejoDoMidi(midiOrigem)}), toque a ${nomeDoIntervalo(intervalo)} acima.`,
      };
    }
  }
  // Cada combinação de raiz e tipo é um item de revisão (a cifra, ex.: "Am7").
  const combinacoes = CLASSES.flatMap((r) => acordes.map((t) => ({ r, t, c: acorde(r, t) })));
  const {
    r: raiz,
    t: tipoAcorde,
    c,
  } = escolherPonderado(aleatorio, combinacoes, ponderar ? (x) => ponderar(x.c.nome) : undefined);
  return {
    tipo,
    raiz,
    tipoAcorde,
    cifra: c.nome,
    notas: c.notas,
    graus: c.graus,
    regiao,
    enunciado: `Toque o arpejo de ${c.nome}, uma nota de cada vez: ${c.graus.join(', ')}.`,
  };
}

/**
 * Sequência de perguntas com seed (mesmo seed, mesmas perguntas). `acordes` limita os tipos de
 * acorde pedidos nos arpejos; sem ele, vale qualquer um.
 */
export function gerarPerguntas(
  tipo: TipoExercicio,
  quantidade: number,
  seed: number,
  regiao: RegiaoExercicio,
  ponderar?: Ponderador,
  acordes: readonly TipoAcorde[] = ACORDES,
): Pergunta[] {
  if (acordes.length === 0) throw new Error('Nenhum tipo de acorde para perguntar');
  if (regiao.casaMin < 0 || regiao.casaMax < regiao.casaMin) {
    throw new Error(`Região inválida: ${regiao.casaMin}–${regiao.casaMax}`);
  }
  const aleatorio = criarAleatorio(seed);
  return Array.from({ length: quantidade }, () =>
    gerarUma(tipo, aleatorio, regiao, ponderar, acordes),
  );
}

/** "Toque a nota X": qualquer oitava vale. */
export function avaliarNota(p: Extract<Pergunta, { tipo: 'nota' }>, midi: number): Avaliacao {
  const croma = Note.chroma(p.classe) ?? 0;
  const pedida = solfejoDaClasse(p.classe);
  if (midi % 12 === croma) return { acerto: true, explicacao: `Isso! Esse é um ${pedida}.` };
  const d = distanciaParaClasse(midi, croma);
  return {
    acerto: false,
    explicacao: `Você tocou ${solfejoDoMidi(midi)}. O ${pedida} mais perto está ${direcao(d)} na mesma corda.`,
  };
}

/** "Toque o intervalo Y a partir desta casa": vale a nota exata, acima da origem. */
export function avaliarIntervalo(
  p: Extract<Pergunta, { tipo: 'intervalo' }>,
  midi: number,
): Avaliacao {
  const pedido = nomeDoIntervalo(p.intervalo);
  if (midi === p.midiAlvo) {
    return { acerto: true, explicacao: `Isso! ${solfejoDoMidi(midi)} é a ${pedido} acima.` };
  }
  const tocado = midi - p.midiOrigem;
  const faltam = p.midiAlvo - midi;
  if ((midi - p.midiAlvo) % 12 === 0) {
    return {
      acerto: false,
      explicacao: `Nota certa (${solfejoDoMidi(midi)}), mas na oitava errada: a ${pedido} fica ${casas(Math.abs(faltam))} ${faltam > 0 ? 'acima' : 'abaixo'} dessa.`,
    };
  }
  if (tocado <= 0) {
    return {
      acerto: false,
      explicacao: `Você tocou ${solfejoDoMidi(midi)}, que não está acima da nota de partida. O intervalo é para cima: a ${pedido} fica ${casas(p.midiAlvo - p.midiOrigem)} acima da casa marcada, na mesma corda.`,
    };
  }
  const nomeTocado = NOME_POR_SEMITONS[tocado] ?? `${tocado} semitons`;
  return {
    acerto: false,
    explicacao: `Você tocou a ${nomeTocado} (${solfejoDoMidi(midi)}). A ${pedido} está ${direcao(faltam)} na mesma corda.`,
  };
}

/**
 * "Toque o arpejo de Z": avalia a nota `indice` da sequência (qualquer oitava). Devolve também
 * se o arpejo terminou.
 */
export function avaliarArpejo(
  p: Extract<Pergunta, { tipo: 'arpejo' }>,
  indice: number,
  midi: number,
): Avaliacao & { concluido: boolean } {
  const esperada = p.notas[indice];
  const grau = p.graus[indice];
  if (esperada === undefined || grau === undefined) {
    throw new Error(`Índice fora do arpejo: ${indice}`);
  }
  const croma = Note.chroma(esperada) ?? 0;
  if (midi % 12 === croma) {
    const concluido = indice === p.notas.length - 1;
    return {
      acerto: true,
      concluido,
      explicacao: concluido
        ? `Arpejo de ${p.cifra} completo!`
        : `Isso, ${grau} (${solfejoDaClasse(esperada)}). Agora a ${p.graus[indice + 1]}.`,
    };
  }
  const daRaiz = (((midi - (Note.chroma(p.raiz) ?? 0)) % 12) + 12) % 12;
  const naoEDoAcorde = !p.notas.some((n) => Note.chroma(n) === midi % 12);
  return {
    acerto: false,
    concluido: false,
    explicacao: `Esperava a ${grau} (${solfejoDaClasse(esperada)}), você tocou ${solfejoDoMidi(midi)}, a ${NOME_POR_SEMITONS[daRaiz]} da raiz${naoEDoAcorde ? ', que nem está no acorde' : ''}. A ${grau} está ${direcao(distanciaParaClasse(midi, croma))} na mesma corda.`,
  };
}

/** Texto do alvo para guardar no histórico. */
export function descreverAlvo(p: Pergunta): string {
  if (p.tipo === 'nota') return p.classe;
  if (p.tipo === 'intervalo') return `${nomeDoMidi(p.midiOrigem)}+${p.intervalo}`;
  return p.cifra;
}
