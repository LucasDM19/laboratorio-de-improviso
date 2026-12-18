/**
 * Zumbido da rede elétrica: 60 Hz no Brasil (50 Hz em boa parte do mundo) e harmônicos.
 * Os filtros notch são estreitos, então não afetam as notas da guitarra; o Mi grave fica em 82 Hz.
 */
export function frequenciasDoZumbido(rede: 50 | 60, harmonicos = 3): number[] {
  return Array.from({ length: harmonicos }, (_, i) => rede * (i + 1));
}

/**
 * Largura de banda de cada notch, em Hz. Estreita o bastante para não encostar nas notas
 * vizinhas dos harmônicos (ex.: Si2 = 123,5 Hz fica a 3,5 Hz do notch de 120 Hz).
 */
export const LARGURA_NOTCH_HZ = 1.5;

export function qDoNotch(frequencia: number): number {
  return frequencia / LARGURA_NOTCH_HZ;
}

/** Corte do passa-altas: abaixo do Mi grave (82,4 Hz) e acima do zumbido fundamental. */
export const CORTE_PASSA_ALTAS_HZ = 70;

export type Canal = 'mistura' | 'esquerdo' | 'direito';

export function rms(buffer: Float32Array): number {
  let soma = 0;
  for (const v of buffer) soma += v * v;
  return buffer.length ? Math.sqrt(soma / buffer.length) : 0;
}
