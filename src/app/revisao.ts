import { itensParaRevisar, ponderadorDeRevisao } from '../progress/revisao';
import { type BancoLab, listarTentativas, type Tentativa } from '../storage';

/** Lê o histórico de um exercício e devolve os pesos da revisão espaçada e o que está vencido. */
export async function carregarRevisao(banco: BancoLab, exercicio: string) {
  try {
    const tentativas = await listarTentativas(banco, { exercicio });
    const agora = Date.now();
    return {
      tentativas,
      ponderar: ponderadorDeRevisao(exercicio, tentativas, agora),
      revisar: itensParaRevisar(exercicio, tentativas, agora),
    };
  } catch {
    // Sem IndexedDB: segue sem revisão.
    return { tentativas: [] as Tentativa[], ponderar: undefined, revisar: [] as string[] };
  }
}
