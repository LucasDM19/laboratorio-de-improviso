import { describe, expect, it } from 'vitest';
import { blues12 } from './progressao';

const cifras = (tom: string, quickChange = false) =>
  blues12(tom, { quickChange }).map((c) => c.cifra);

describe('blues12', () => {
  it('blues em Lá na forma padrão', () => {
    expect(cifras('A')).toEqual([
      'A7',
      'A7',
      'A7',
      'A7',
      'D7',
      'D7',
      'A7',
      'A7',
      'E7',
      'D7',
      'A7',
      'E7',
    ]);
  });

  it('quick change coloca o IV7 no 2º compasso', () => {
    expect(cifras('A', true).slice(0, 4)).toEqual(['A7', 'D7', 'A7', 'A7']);
  });

  it.each([
    ['E', ['E7', 'A7', 'B7']],
    ['F', ['F7', 'Bb7', 'C7']],
    ['Bb', ['Bb7', 'Eb7', 'F7']],
    ['C#', ['C#7', 'F#7', 'Ab7']],
    ['G', ['G7', 'C7', 'D7']],
  ])('graus I, IV e V em %s', (tom, [i, iv, v]) => {
    const c = cifras(tom);
    expect([c[0], c[4], c[8]]).toEqual([i, iv, v]);
  });

  it('numera os compassos de 1 a 12 e informa o grau', () => {
    const b = blues12('A');
    expect(b.map((c) => c.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(b[8]?.grau).toBe('V7');
  });

  it('ignora a oitava do tom e rejeita tom inválido', () => {
    expect(cifras('A3')[0]).toBe('A7');
    expect(() => blues12('H')).toThrow('Tom inválido');
  });
});
