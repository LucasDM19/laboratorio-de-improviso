import { describe, expect, it } from 'vitest';
import { midiParaFrequencia } from '../../core';
import {
  CORTE_PASSA_ALTAS_HZ,
  frequenciasDoZumbido,
  LARGURA_NOTCH_HZ,
  qDoNotch,
  rms,
} from './filtros';

describe('filtros de zumbido', () => {
  it('lista a fundamental e os harmônicos', () => {
    expect(frequenciasDoZumbido(60)).toEqual([60, 120, 180]);
    expect(frequenciasDoZumbido(50, 2)).toEqual([50, 100]);
  });

  it('os notches tiram menos de 1 dB de qualquer nota da guitarra (redes de 50 e 60 Hz)', () => {
    for (const rede of [50, 60] as const) {
      for (const f of frequenciasDoZumbido(rede)) {
        expect(f / qDoNotch(f)).toBeCloseTo(LARGURA_NOTCH_HZ);
        for (let midi = 40; midi <= 88; midi++) {
          // Resposta aproximada de um notch de 2ª ordem a d Hz do centro: d / √(d² + (B/2)²).
          const d = Math.abs(midiParaFrequencia(midi) - f);
          const ganho = d / Math.sqrt(d * d + (LARGURA_NOTCH_HZ / 2) ** 2);
          expect(20 * Math.log10(ganho)).toBeGreaterThan(-1); // perde menos de 1 dB
        }
      }
    }
    expect(CORTE_PASSA_ALTAS_HZ).toBeLessThan(82.41);
    expect(CORTE_PASSA_ALTAS_HZ).toBeGreaterThan(60);
  });
});

describe('rms', () => {
  it('de uma senoide de amplitude 1 é ~0,707', () => {
    const b = new Float32Array(4800).map((_, i) => Math.sin((2 * Math.PI * 440 * i) / 48000));
    expect(rms(b)).toBeCloseTo(Math.SQRT1_2, 2);
  });
  it('de buffer vazio é 0', () => {
    expect(rms(new Float32Array(0))).toBe(0);
  });
});
