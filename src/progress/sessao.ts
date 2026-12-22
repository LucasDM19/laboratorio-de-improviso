import { MISSOES, type Missao } from '../content/missoes';
import type { TipoAcorde } from '../core';
import { nivelDoDiagnostico } from './diagnostico';
import { diaLocal, nivelDoXp, resumirProgresso } from './pontuacao';
import type { TentativaParaRevisao } from './revisao';
import { acordesApresentados } from './trilha';

/**
 * Monta a "Sessão de hoje" (issues #27 e #38): aquecimento no braço, treino de ouvido e uma
 * missão de jam, escolhidos pelo histórico. Puro e determinístico para o mesmo dia e histórico.
 */

export type RegiaoSessao = 'aberta' | 'v' | 'vii' | 'agudo';

export type Etapa =
  | {
      modulo: 'braco';
      tipo: 'nota' | 'intervalo' | 'arpejo';
      regiao: RegiaoSessao;
      quantidade: number;
      /** Nos arpejos: só os tipos de acorde que a trilha já apresentou. */
      acordes?: TipoAcorde[];
      titulo: string;
    }
  | {
      modulo: 'ouvido';
      tipo: 'intervalo-melodico' | 'triades';
      nivel: 1 | 2 | 3;
      quantidade: number;
      titulo: string;
    }
  | { modulo: 'jam'; tipo: 'missao'; missao: string; titulo: string };

const REGIOES: RegiaoSessao[] = ['aberta', 'v', 'vii', 'agudo'];
const NOME_REGIAO: Record<RegiaoSessao, string> = {
  aberta: 'região aberta',
  v: 'posição V',
  vii: 'posição VII',
  agudo: 'casas 12 a 17',
};
export const PERGUNTAS_POR_ETAPA = 6;

/** Nível de intervalos: sobe quando as últimas 20 respostas do nível atual passam de 80%. */
export function nivelDeIntervalos(tentativas: readonly TentativaParaRevisao[]): 1 | 2 | 3 {
  const ultimas = tentativas
    .filter((t) => t.exercicio === 'ouvido:intervalo-melodico')
    .sort((a, b) => a.data - b.data)
    .slice(-40);
  const taxa = (ts: TentativaParaRevisao[]) => ts.filter((t) => t.acerto).length / ts.length;
  if (ultimas.length >= 40 && taxa(ultimas) >= 0.9) return 3;
  const vinte = ultimas.slice(-20);
  if (vinte.length >= 20 && taxa(vinte) >= 0.8) return 2;
  return 1;
}

/** Missões cumpridas (ids distintos). */
function cumpridas(tentativas: readonly TentativaParaRevisao[]): Set<string> {
  return new Set(
    tentativas.filter((t) => t.exercicio.startsWith('jam:') && t.acerto).map((t) => t.alvo),
  );
}

/**
 * Nível das missões: o próximo abre quando 2 missões do nível atual foram cumpridas. O diagnóstico
 * inicial (issue #49) pode começar num nível acima.
 */
export function nivelDeMissoes(
  tentativas: readonly TentativaParaRevisao[],
  missoes: readonly Missao[] = MISSOES,
): 1 | 2 | 3 {
  const feitas = cumpridas(tentativas);
  let nivel: 1 | 2 | 3 = nivelDoDiagnostico(tentativas) ?? 1;
  while (nivel < 3) {
    const doNivel = missoes.filter((m) => m.nivel === nivel && feitas.has(m.id)).length;
    if (doNivel < 2) break;
    nivel = (nivel + 1) as 2 | 3;
  }
  return nivel;
}

/**
 * A missão do dia: do nível atual, primeiro as ainda não cumpridas, girando pelo dia para não
 * repetir sempre a mesma.
 */
export function missaoDoDia(
  tentativas: readonly TentativaParaRevisao[],
  dia: number,
  missoes: readonly Missao[] = MISSOES,
): Missao {
  const nivel = nivelDeMissoes(tentativas, missoes);
  const feitas = cumpridas(tentativas);
  const doNivel = missoes.filter((m) => m.nivel === nivel);
  const pendentes = doNivel.filter((m) => !feitas.has(m.id));
  const lista = pendentes.length ? pendentes : doNivel;
  return lista[((dia % lista.length) + lista.length) % lista.length] as Missao;
}

export function planejarSessao(
  tentativas: readonly TentativaParaRevisao[],
  agora: number,
  fusoMin: number,
): Etapa[] {
  const dia = diaLocal(agora, fusoMin);
  const regiao = REGIOES[
    ((dia % REGIOES.length) + REGIOES.length) % REGIOES.length
  ] as RegiaoSessao;
  const resumo = resumirProgresso(tentativas, agora, fusoMin);
  const nivelBraco = nivelDoXp(
    resumo.habilidades.find((h) => h.habilidade === 'braco')?.xp ?? 0,
  ).nivel;
  // Começa só achando notas; a partir do nível 2 do braço, alterna intervalos e arpejos.
  // Arpejo só entra depois de uma lição da trilha apresentar os acordes; até lá, mais notas.
  const acordes = acordesApresentados(tentativas);
  const segundo: 'nota' | 'intervalo' | 'arpejo' =
    nivelBraco < 2 ? 'nota' : dia % 2 === 0 ? 'intervalo' : acordes.length > 0 ? 'arpejo' : 'nota';
  const regiaoSegunda = REGIOES[(REGIOES.indexOf(regiao) + 1) % REGIOES.length] as RegiaoSessao;
  const nivel = nivelDeIntervalos(tentativas);
  const missao = missaoDoDia(tentativas, dia);
  const tituloSegundo =
    segundo === 'nota'
      ? `Achar notas na ${NOME_REGIAO[regiaoSegunda]}`
      : segundo === 'intervalo'
        ? `Intervalos no braço, ${NOME_REGIAO[regiaoSegunda]}`
        : `Arpejos na ${NOME_REGIAO[regiaoSegunda]}`;
  // Ouvido: intervalos; com o nível 3 de intervalos, alterna com acordes.
  const ouvido: 'intervalo-melodico' | 'triades' =
    nivel === 3 && dia % 2 === 1 ? 'triades' : 'intervalo-melodico';
  return [
    {
      modulo: 'braco',
      tipo: 'nota',
      regiao,
      quantidade: PERGUNTAS_POR_ETAPA,
      titulo: `Aquecimento: achar notas na ${NOME_REGIAO[regiao]}`,
    },
    {
      modulo: 'braco',
      tipo: segundo,
      regiao: regiaoSegunda,
      quantidade: PERGUNTAS_POR_ETAPA,
      titulo: tituloSegundo,
      ...(segundo === 'arpejo' && { acordes }),
    },
    {
      modulo: 'ouvido',
      tipo: ouvido,
      nivel,
      quantidade: PERGUNTAS_POR_ETAPA,
      titulo: ouvido === 'triades' ? 'Ouvido: tríades' : `Ouvido: intervalos (nível ${nivel})`,
    },
    {
      modulo: 'jam',
      tipo: 'missao',
      missao: missao.id,
      titulo: `Jam: ${missao.titulo}`,
    },
  ];
}
