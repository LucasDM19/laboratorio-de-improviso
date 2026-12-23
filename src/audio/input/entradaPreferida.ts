import {
  type Detector,
  type Entrada,
  iniciarDetector,
  listarEntradas,
  type OpcoesDetector,
} from './detectorAltura';
import type { Quadro } from './estabilizador';
import type { Canal } from './filtros';
import { medir } from './microfone';

/** A entrada escolhida no teste do microfone, que vale para os treinos, a jam e a sessão. */
export interface EntradaPreferida {
  entrada: Entrada | null;
  canal: Canal;
  filtrarZumbido: boolean;
}

const CHAVE = 'entrada-preferida';
const PADRAO: EntradaPreferida = { entrada: null, canal: 'mistura', filtrarZumbido: true };
const CANAIS: readonly unknown[] = ['mistura', 'esquerdo', 'direito'];

export function lerEntradaPreferida(): EntradaPreferida {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<EntradaPreferida>;
    const e = p.entrada;
    return {
      entrada:
        typeof e?.id === 'string' && typeof e.nome === 'string' ? { id: e.id, nome: e.nome } : null,
      canal: CANAIS.includes(p.canal) ? (p.canal as Canal) : PADRAO.canal,
      filtrarZumbido: p.filtrarZumbido !== false,
    };
  } catch {
    return PADRAO;
  }
}

export function salvarEntradaPreferida(mudanca: Partial<EntradaPreferida>) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...lerEntradaPreferida(), ...mudanca }));
  } catch {
    // Sem armazenamento, a escolha vale só nesta tela.
  }
}

const naoExiste = (e: unknown) =>
  e instanceof Error && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError');

/**
 * Abre a entrada escolhida no teste do microfone. O navegador pode trocar os ids entre visitas,
 * então, se o id não existe mais, procura pelo nome. Sem ela, fica a entrada padrão, com os dois
 * canais: o canal escolhido era da outra entrada.
 */
export async function abrirEntradaPreferida(aoQuadro: (q: Quadro) => void): Promise<Detector> {
  const { entrada, canal, filtrarZumbido } = lerEntradaPreferida();
  const abrir = (o: OpcoesDetector) => iniciarDetector(aoQuadro, { filtrarZumbido, ...o });
  if (!entrada) return abrir({ canal });
  try {
    return await abrir({ idEntrada: entrada.id, canal });
  } catch (e) {
    if (!naoExiste(e)) throw e;
  }
  // Os nomes só aparecem com a permissão dada, por isso abre a padrão antes de procurar.
  const padrao = await abrir({ canal: 'mistura' });
  const mesma = (await medir('listar as entradas', listarEntradas).catch(() => [])).find(
    (d) => d.nome === entrada.nome,
  );
  if (!mesma) return padrao;
  padrao.parar();
  // Guarda o id novo, para a próxima abertura acertar de primeira.
  salvarEntradaPreferida({ entrada: mesma });
  return abrir({ idEntrada: mesma.id, canal });
}
