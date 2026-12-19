import type { BancoLab, Gravacao } from './banco';

/** Diário de gravações (issue #39): guardar, listar, apagar e medir o espaço usado. */

export type NovaGravacao = Omit<Gravacao, 'id' | 'audio' | 'tipo'>;

/** Guarda a gravação; o áudio vira bytes (Blob em IndexedDB falha em alguns Safari). */
export async function salvarGravacao(
  db: BancoLab,
  dados: Blob,
  info: NovaGravacao,
): Promise<number> {
  const audio = await dados.arrayBuffer();
  return (await db.gravacoes.add({ ...info, audio, tipo: dados.type || 'audio/webm' })) as number;
}

/** Da mais recente para a mais antiga. */
export async function listarGravacoes(db: BancoLab): Promise<Gravacao[]> {
  return db.gravacoes.orderBy('data').reverse().toArray();
}

export async function apagarGravacao(db: BancoLab, id: number): Promise<void> {
  await db.gravacoes.delete(id);
}

export function bytesUsados(gravacoes: readonly Pick<Gravacao, 'audio'>[]): number {
  return gravacoes.reduce((s, g) => s + g.audio.byteLength, 0);
}

/** "850 KB", "3,2 MB". */
export function formatarBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

/** Pede ao navegador para não apagar os dados sozinho quando faltar espaço. */
export async function pedirArmazenamentoPersistente(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
