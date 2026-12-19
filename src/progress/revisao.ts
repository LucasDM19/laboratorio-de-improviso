/**
 * Revisão espaçada (issue #25) com caixas de Leitner: cada item (uma nota no braço, um
 * intervalo, um tipo de acorde) sobe de caixa quando você acerta e volta à caixa 1 quando erra.
 * Quanto mais baixa a caixa, mais cedo e mais vezes o item volta. Puro: recebe as tentativas.
 */

export interface TentativaParaRevisao {
  exercicio: string;
  alvo: string;
  acerto: boolean;
  /** ms desde 1970. */
  data: number;
}

export interface EstadoItem {
  caixa: number;
  ultima: number;
  acertos: number;
  erros: number;
}

const DIA = 24 * 60 * 60 * 1000;
export const CAIXA_MAXIMA = 5;
/** Quanto tempo esperar antes de rever, por caixa (caixa 1 = já). */
export const INTERVALO_POR_CAIXA = [0, 0, 1 * DIA, 3 * DIA, 7 * DIA, 14 * DIA] as const;

/**
 * Chave do item de revisão. No intervalo do braço o alvo guarda a casa de partida
 * ("A2+3M"), mas o que se aprende é o intervalo, então a chave fica só "3M".
 */
export function chaveDoItem(exercicio: string, alvo: string): string {
  const item = exercicio === 'braco:intervalo' ? (alvo.split('+')[1] ?? alvo) : alvo;
  return `${exercicio}|${item}`;
}

export function estadoDosItens(
  tentativas: readonly TentativaParaRevisao[],
): Map<string, EstadoItem> {
  const estados = new Map<string, EstadoItem>();
  const ordenadas = [...tentativas].sort((a, b) => a.data - b.data);
  for (const t of ordenadas) {
    const chave = chaveDoItem(t.exercicio, t.alvo);
    const e = estados.get(chave) ?? { caixa: 1, ultima: t.data, acertos: 0, erros: 0 };
    estados.set(chave, {
      caixa: t.acerto ? Math.min(CAIXA_MAXIMA, e.caixa + 1) : 1,
      ultima: t.data,
      acertos: e.acertos + (t.acerto ? 1 : 0),
      erros: e.erros + (t.acerto ? 0 : 1),
    });
  }
  return estados;
}

export function estaDevido(e: EstadoItem, agora: number): boolean {
  return agora - e.ultima >= (INTERVALO_POR_CAIXA[e.caixa] ?? 0);
}

/**
 * Peso para sortear um item: os errados e vencidos aparecem bem mais; os dominados e ainda
 * não vencidos quase somem (mas não totalmente, para não esquecer).
 */
export function pesoDoItem(e: EstadoItem | undefined, agora: number): number {
  if (!e) return 1; // nunca visto
  if (!estaDevido(e, agora)) return 0.25;
  return e.caixa === 1 ? 4 : e.caixa === 2 ? 2 : 1;
}

/** Função de peso por item de um exercício, pronta para os geradores de perguntas. */
export function ponderadorDeRevisao(
  exercicio: string,
  tentativas: readonly TentativaParaRevisao[],
  agora: number,
): (item: string) => number {
  const estados = estadoDosItens(tentativas.filter((t) => t.exercicio === exercicio));
  return (item) => pesoDoItem(estados.get(`${exercicio}|${item}`), agora);
}

/** Itens de um exercício vencidos agora (para mostrar "N para revisar"). */
export function itensParaRevisar(
  exercicio: string,
  tentativas: readonly TentativaParaRevisao[],
  agora: number,
): string[] {
  const res: string[] = [];
  for (const [chave, e] of estadoDosItens(tentativas.filter((t) => t.exercicio === exercicio))) {
    if (e.erros > 0 && e.caixa <= 2 && estaDevido(e, agora))
      res.push(chave.split('|')[1] as string);
  }
  return res.sort();
}
