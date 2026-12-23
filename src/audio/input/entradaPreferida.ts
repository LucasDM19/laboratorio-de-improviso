import {
  type Detector,
  type Entrada,
  iniciarDetector,
  listarEntradas,
  type OpcoesDetector,
} from './detectorAltura';
import type { Quadro } from './estabilizador';
import type { Canal } from './filtros';
import { fecharMicrofone, medir, microfoneEmUso, zerarTempos } from './microfone';

/** A entrada escolhida no teste do microfone, que vale para os treinos, a jam e a sessão. */
export interface EntradaPreferida {
  entrada: Entrada | null;
  canal: Canal;
  filtrarZumbido: boolean;
  /** A pessoa deixou o microfone ligado: o app pode reabrir sozinho, com a permissão já dada. */
  ligado: boolean;
}

const CHAVE = 'entrada-preferida';
const PADRAO: EntradaPreferida = {
  entrada: null,
  canal: 'mistura',
  filtrarZumbido: true,
  ligado: false,
};
const CANAIS: readonly unknown[] = ['mistura', 'esquerdo', 'direito'];

export function lerEntradaPreferida(): EntradaPreferida {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<EntradaPreferida>;
    const e = p.entrada;
    const entrada =
      typeof e?.id === 'string' && typeof e.nome === 'string' ? { id: e.id, nome: e.nome } : null;
    return {
      entrada,
      canal: CANAIS.includes(p.canal) ? (p.canal as Canal) : PADRAO.canal,
      filtrarZumbido: p.filtrarZumbido !== false,
      // Quem já tinha escolhido uma entrada, antes de existir este campo, usa o microfone.
      ligado: p.ligado ?? entrada !== null,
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
  if (!microfoneEmUso()) zerarTempos();
  const detector = await abrirEscolhida(aoQuadro);
  salvarEntradaPreferida({ ligado: true });
  return detector;
}

/** "Desligar microfone": fecha de verdade, e o app não reabre sozinho. */
export function desligarEntrada() {
  salvarEntradaPreferida({ ligado: false });
  fecharMicrofone();
}

/** Dá para ouvir sem perguntar nada? Já aberto, ou deixado ligado e com a permissão dada. */
export async function podeOuvirSozinho(): Promise<boolean> {
  if (microfoneEmUso()) return true;
  if (!lerEntradaPreferida().ligado) return false;
  try {
    const p = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return p.state === 'granted';
  } catch {
    return false; // navegador que não informa a permissão: espera o clique
  }
}

/**
 * Abre a entrada assim que o app carrega, para a espera de uma interface lenta passar antes de a
 * pessoa chegar ao exercício. Sem uso, ela fecha sozinha (ver microfone.ts).
 */
export async function adiantarMicrofone() {
  if (microfoneEmUso() || !(await podeOuvirSozinho())) return;
  try {
    (await abrirEntradaPreferida(() => {})).parar();
  } catch {
    // Quem abrir o exercício tenta de novo e mostra o erro.
  }
}

async function abrirEscolhida(aoQuadro: (q: Quadro) => void): Promise<Detector> {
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
