import { diaLocal } from './pontuacao';
import type { TentativaParaRevisao } from './revisao';

/**
 * Relatório da validação do MVP (issue #51, plano §8): as métricas que dá para calcular do
 * histórico do aparelho, para o Lucas e os testadores copiarem no formulário de retorno.
 * Nada sai do aparelho; a pessoa decide o que colar.
 */

export const DIAS_DA_VALIDACAO = 21;
/** Pausa que separa duas sessões no mesmo dia. */
export const PAUSA_ENTRE_SESSOES_MS = 30 * 60_000;
/** Uma sessão com uma tentativa só ainda conta um minuto. */
const MINIMO_SESSAO_MS = 60_000;

type Tentativa = Pick<TentativaParaRevisao, 'exercicio' | 'acerto' | 'data'> & {
  detalhes?: Record<string, unknown>;
};

export interface Comparacao {
  /** Valor na primeira semana da janela e na última (0–1), ou null sem dados. */
  inicio: number | null;
  fim: number | null;
}

export interface RelatorioValidacao {
  /** Primeiro e último dia da janela, no calendário local, como meia-noite UTC desse dia. */
  de: number;
  ate: number;
  diasPraticados: number;
  sessoes: number;
  /** Duração média das sessões, em minutos, ou null sem sessões. */
  minutosPorSessao: number | null;
  /** Acerto nos treinos de braço e ouvido. */
  acerto: Comparacao;
  /** Pontuação média nas missões "termine a frase em nota do acorde" (fração das frases). */
  frasesNoAcorde: Comparacao;
  missoesCumpridas: number;
  licoesConcluidas: number;
}

const ehTreino = (t: Tentativa) =>
  t.exercicio.startsWith('braco:') || t.exercicio.startsWith('ouvido:');

function media(valores: number[]): number | null {
  return valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : null;
}

export function relatorioDeValidacao(
  tentativas: readonly Tentativa[],
  agora: number,
  fusoMin: number,
  dias = DIAS_DA_VALIDACAO,
): RelatorioValidacao {
  const hoje = diaLocal(agora, fusoMin);
  const primeiroDia = hoje - dias + 1;
  const naJanela = tentativas
    .filter((t) => diaLocal(t.data, fusoMin) >= primeiroDia && t.data <= agora)
    .sort((a, b) => a.data - b.data);
  const praticas = naJanela.filter(
    (t) => t.exercicio !== 'diagnostico' && t.exercicio !== 'teste:microfone',
  );

  // Sessões: tentativas separadas por pausas de mais de 30 minutos.
  const duracoes: number[] = [];
  let inicio: number | null = null;
  let ultimo = 0;
  for (const t of praticas) {
    if (inicio === null || t.data - ultimo > PAUSA_ENTRE_SESSOES_MS) {
      if (inicio !== null) duracoes.push(Math.max(MINIMO_SESSAO_MS, ultimo - inicio));
      inicio = t.data;
    }
    ultimo = t.data;
  }
  if (inicio !== null) duracoes.push(Math.max(MINIMO_SESSAO_MS, ultimo - inicio));

  const semana = (t: Tentativa) => {
    const d = diaLocal(t.data, fusoMin);
    return d < primeiroDia + 7 ? 'inicio' : d > hoje - 7 ? 'fim' : null;
  };
  const comparar = (ts: Tentativa[], valor: (t: Tentativa) => number): Comparacao => ({
    inicio: media(ts.filter((t) => semana(t) === 'inicio').map(valor)),
    fim: media(ts.filter((t) => semana(t) === 'fim').map(valor)),
  });
  const pontuacao = (t: Tentativa) =>
    typeof t.detalhes?.pontuacao === 'number' ? t.detalhes.pontuacao : t.acerto ? 1 : 0;

  return {
    de: primeiroDia * 86_400_000,
    ate: hoje * 86_400_000,
    diasPraticados: new Set(praticas.map((t) => diaLocal(t.data, fusoMin))).size,
    sessoes: duracoes.length,
    minutosPorSessao: duracoes.length ? (media(duracoes) as number) / 60_000 : null,
    acerto: comparar(praticas.filter(ehTreino), (t) => (t.acerto ? 1 : 0)),
    frasesNoAcorde: comparar(
      praticas.filter((t) => t.exercicio === 'jam:final-de-frase'),
      pontuacao,
    ),
    missoesCumpridas: praticas.filter((t) => t.exercicio.startsWith('jam:') && t.acerto).length,
    licoesConcluidas: praticas.filter((t) => t.exercicio === 'licao' && t.acerto).length,
  };
}

const pct = (x: number | null) => (x === null ? 'sem dados' : `${Math.round(x * 100)}%`);

/** O relatório em texto, pronto para colar no formulário de retorno. */
export function relatorioEmTexto(r: RelatorioValidacao): string {
  const data = (ms: number) => new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  return [
    `Laboratório de Improviso: relatório de ${data(r.de)} a ${data(r.ate)}`,
    `Dias com prática: ${r.diasPraticados} de ${Math.round((r.ate - r.de) / 86_400_000) + 1}`,
    `Sessões: ${r.sessoes}, média de ${r.minutosPorSessao === null ? '—' : Math.round(r.minutosPorSessao)} min`,
    `Acerto em braço e ouvido: 1ª semana ${pct(r.acerto.inicio)}, última semana ${pct(r.acerto.fim)}`,
    `Frases terminadas em nota do acorde: 1ª semana ${pct(r.frasesNoAcorde.inicio)}, última semana ${pct(r.frasesNoAcorde.fim)}`,
    `Missões cumpridas: ${r.missoesCumpridas} · Lições concluídas: ${r.licoesConcluidas}`,
  ].join('\n');
}
