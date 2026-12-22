import type { TentativaParaRevisao } from './revisao';

/**
 * Quanto do acorde fica marcado no braço num arpejo: tudo enquanto ele é novo, só a fundamental
 * depois do primeiro acerto e nada depois do segundo. Um erro (ou pedir ajuda) volta um passo.
 */
export type Apoio = 'todas' | 'raiz' | 'nenhuma';

const PASSOS: readonly Apoio[] = ['todas', 'raiz', 'nenhuma'];

export function apoioDoArpejo(tentativas: readonly TentativaParaRevisao[], cifra: string): Apoio {
  const passo = tentativas
    .filter((t) => t.exercicio === 'braco:arpejo' && t.alvo === cifra)
    .sort((a, b) => a.data - b.data)
    .reduce((n, t) => Math.min(PASSOS.length - 1, Math.max(0, n + (t.acerto ? 1 : -1))), 0);
  return PASSOS[passo] as Apoio;
}
