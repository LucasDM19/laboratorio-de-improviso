import { FONTES } from '../content/carregar';
import { LICOES, type Licao, type Pratica } from '../content/licoes';
import type { TipoAcorde } from '../core';
import { nivelDoDiagnostico } from './diagnostico';
import type { TentativaParaRevisao } from './revisao';

/**
 * Progresso na trilha (issue #48). Uma lição fica concluída quando a prática dela passa da meta;
 * isso é guardado como uma tentativa do exercício "licao", com a lição no alvo.
 */

export const EXERCICIO_LICAO = 'licao';

type TentativaDaTrilha = Pick<TentativaParaRevisao, 'exercicio' | 'alvo' | 'acerto' | 'data'>;

export function licoesConcluidas(tentativas: readonly TentativaDaTrilha[]): Set<string> {
  return new Set(
    tentativas.filter((t) => t.exercicio === EXERCICIO_LICAO && t.acerto).map((t) => t.alvo),
  );
}

/**
 * Tipos de acorde já apresentados pelas lições concluídas. O diagnóstico não conta: ele não testa
 * arpejos, então pular um nível não quer dizer que a pessoa os conheça.
 */
export function acordesApresentados(
  tentativas: readonly TentativaDaTrilha[],
  licoes: readonly Licao[] = LICOES,
): TipoAcorde[] {
  const feitas = licoesConcluidas(tentativas);
  return [...new Set(licoes.filter((l) => feitas.has(l.id)).flatMap((l) => l.acordes))];
}

/**
 * A primeira lição ainda não concluída, na ordem da trilha; null quando acabou. Os níveis abaixo
 * do que o diagnóstico indicou ficam opcionais e não entram aqui.
 */
export function proximaLicao(
  tentativas: readonly TentativaDaTrilha[],
  licoes: readonly Licao[] = LICOES,
): Licao | null {
  const feitas = licoesConcluidas(tentativas);
  const inicio = nivelDoDiagnostico(tentativas) ?? 1;
  return licoes.find((l) => l.nivel >= inicio && !feitas.has(l.id)) ?? null;
}

export interface NivelDaTrilha {
  nivel: number;
  tema: string;
  licoes: Licao[];
  feitas: number;
}

export function niveisDaTrilha(
  tentativas: readonly TentativaDaTrilha[],
  licoes: readonly Licao[] = LICOES,
): NivelDaTrilha[] {
  const feitas = licoesConcluidas(tentativas);
  const niveis = [...new Set(licoes.map((l) => l.nivel))].sort((a, b) => a - b);
  return niveis.map((nivel) => {
    const doNivel = licoes.filter((l) => l.nivel === nivel);
    return {
      nivel,
      tema: FONTES.niveis.find((n) => n.nivel === nivel)?.tema ?? `Nível ${nivel}`,
      licoes: doNivel,
      feitas: doNivel.filter((l) => feitas.has(l.id)).length,
    };
  });
}

export type ResultadoDaPratica = { acertos: number; total: number } | { passou: boolean };

/** Se a prática passou da meta da lição. */
export function praticaPassou(p: Pratica, r: ResultadoDaPratica): boolean {
  if ('passou' in r) return p.tipo === 'jam' && r.passou;
  if (p.tipo === 'jam' || r.total === 0) return false;
  return r.acertos / r.total >= p.meta - 1e-9;
}

/** A lição que vem depois de `id`, ou null se é a última. */
export function licaoSeguinte(id: string, licoes: readonly Licao[] = LICOES): Licao | null {
  const i = licoes.findIndex((l) => l.id === id);
  return i < 0 ? null : (licoes[i + 1] ?? null);
}
