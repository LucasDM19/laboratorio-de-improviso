/** Gerador pseudoaleatório com seed (mulberry32): o mesmo seed gera a mesma sequência. */
export function criarAleatorio(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function inteiroEntre(aleatorio: () => number, min: number, max: number): number {
  return min + Math.floor(aleatorio() * (max - min + 1));
}

/**
 * Escolhe um item com probabilidade proporcional ao peso. Com pesos iguais, dá o mesmo
 * resultado que sortear um índice com `inteiroEntre` (consome um único número aleatório).
 */
export function escolherPonderado<T>(
  aleatorio: () => number,
  itens: readonly T[],
  peso: (item: T) => number = () => 1,
): T {
  if (itens.length === 0) throw new Error('Nada para escolher');
  const pesos = itens.map((i) => Math.max(0, peso(i)));
  const total = pesos.reduce((a, b) => a + b, 0);
  if (total <= 0) return itens[Math.floor(aleatorio() * itens.length)] as T;
  let alvo = aleatorio() * total;
  for (let i = 0; i < itens.length; i++) {
    alvo -= pesos[i] as number;
    if (alvo < 0) return itens[i] as T;
  }
  return itens[itens.length - 1] as T;
}
