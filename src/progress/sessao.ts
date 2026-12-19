import { diaLocal, nivelDoXp, resumirProgresso } from './pontuacao';
import type { TentativaParaRevisao } from './revisao';

/**
 * Monta a "Sessão de hoje" (issue #27): um aquecimento curto no braço e um treino de ouvido,
 * escolhidos pelo histórico. Puro e determinístico para o mesmo dia e histórico.
 */

export type RegiaoSessao = 'aberta' | 'v' | 'vii' | 'agudo';

export type Etapa =
  | {
      modulo: 'braco';
      tipo: 'nota' | 'intervalo' | 'arpejo';
      regiao: RegiaoSessao;
      quantidade: number;
      titulo: string;
    }
  | {
      modulo: 'ouvido';
      tipo: 'intervalo-melodico' | 'triades';
      nivel: 1 | 2 | 3;
      quantidade: number;
      titulo: string;
    };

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
  const segundo: 'nota' | 'intervalo' | 'arpejo' =
    nivelBraco < 2 ? 'nota' : dia % 2 === 0 ? 'intervalo' : 'arpejo';
  const regiaoSegunda = REGIOES[(REGIOES.indexOf(regiao) + 1) % REGIOES.length] as RegiaoSessao;
  const nivel = nivelDeIntervalos(tentativas);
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
    },
    {
      modulo: 'ouvido',
      tipo: ouvido,
      nivel,
      quantidade: PERGUNTAS_POR_ETAPA,
      titulo: ouvido === 'triades' ? 'Ouvido: tríades' : `Ouvido: intervalos (nível ${nivel})`,
    },
  ];
}
