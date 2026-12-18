import { midiNaPosicao, nomeDoMidi, type PosicaoNoBraco } from '../core';
import { criarAleatorio, inteiroEntre } from './aleatorio';

/**
 * Teste guiado do spike de detecção de altura (issue #3): o app sorteia uma posição
 * entre as casas 0 e 12 e verifica se a nota detectada pelo microfone é a esperada.
 */

export interface Alvo extends PosicaoNoBraco {
  midi: number;
  nome: string;
}

export interface Tentativa {
  alvo: Alvo;
  /**
   * O próprio alvo, se ele foi tocado dentro do tempo limite; senão a última nota ouvida,
   * ou null se nada foi detectado.
   */
  midiDetectado: number | null;
  /** Milissegundos entre o ataque da nota e a detecção estável. */
  latenciaMs: number | null;
  /** Notas diferentes do alvo ouvidas antes dele (procurando a casa, cordas soltas soando...). */
  notasNoCaminho?: readonly number[];
  /** Desvio em cents do alvo quando acertado (indica a afinação do instrumento). */
  cents?: number | null;
}

export interface Placar {
  total: number;
  acertos: number;
  /** Erros de exatamente uma oitava (comum com harmônicos), contados à parte. */
  errosDeOitava: number;
  semDeteccao: number;
  /** 0–1 */
  taxaAcerto: number;
  latenciaMedianaMs: number | null;
  latenciaP90Ms: number | null;
  /** Total de notas ouvidas no caminho até os alvos. */
  notasNoCaminho: number;
  /** Mediana do desvio em cents nos acertos: perto de 0 = instrumento afinado. */
  desvioCentsMediano: number | null;
  /** Critério da issue #3: ≥ 95% de acerto e latência mediana < 100 ms, com ≥ 20 tentativas. */
  aprovado: boolean;
}

export const TENTATIVAS_MINIMAS = 20;

export function gerarAlvos(seed: number, quantidade: number, casaMaxima = 12): Alvo[] {
  const aleatorio = criarAleatorio(seed);
  const alvos: Alvo[] = [];
  for (let i = 0; i < quantidade; i++) {
    const corda = inteiroEntre(aleatorio, 1, 6);
    const casa = inteiroEntre(aleatorio, 0, casaMaxima);
    const midi = midiNaPosicao({ corda, casa });
    alvos.push({ corda, casa, midi, nome: nomeDoMidi(midi) });
  }
  return alvos;
}

function percentil(valores: number[], p: number): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const indice = Math.min(ordenados.length - 1, Math.ceil(p * ordenados.length) - 1);
  return ordenados[Math.max(0, indice)] as number;
}

export function calcularPlacar(tentativas: readonly Tentativa[]): Placar {
  let acertos = 0;
  let errosDeOitava = 0;
  let semDeteccao = 0;
  const latencias: number[] = [];
  const desvios: number[] = [];
  let notasNoCaminho = 0;
  for (const t of tentativas) {
    notasNoCaminho += t.notasNoCaminho?.length ?? 0;
    if (t.midiDetectado === null) {
      semDeteccao++;
      continue;
    }
    const diferenca = Math.abs(t.midiDetectado - t.alvo.midi);
    if (diferenca === 0) {
      acertos++;
      if (t.latenciaMs !== null) latencias.push(t.latenciaMs);
      if (t.cents !== undefined && t.cents !== null) desvios.push(t.cents);
    } else if (diferenca % 12 === 0) {
      errosDeOitava++;
    }
  }
  const total = tentativas.length;
  const taxaAcerto = total === 0 ? 0 : acertos / total;
  const latenciaMedianaMs = percentil(latencias, 0.5);
  return {
    total,
    acertos,
    errosDeOitava,
    semDeteccao,
    taxaAcerto,
    latenciaMedianaMs,
    latenciaP90Ms: percentil(latencias, 0.9),
    notasNoCaminho,
    desvioCentsMediano: percentil(desvios, 0.5),
    aprovado:
      total >= TENTATIVAS_MINIMAS &&
      taxaAcerto >= 0.95 &&
      latenciaMedianaMs !== null &&
      latenciaMedianaMs < 100,
  };
}
