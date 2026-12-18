import { describe, expect, it } from 'vitest';
import { midiNaPosicao, nomeNaPosicao } from './fretboard';

describe('braço em afinação padrão', () => {
  it.each([
    [6, 0, 'E2'],
    [5, 0, 'A2'],
    [4, 0, 'D3'],
    [3, 0, 'G3'],
    [2, 0, 'B3'],
    [1, 0, 'E4'],
    [6, 5, 'A2'],
    [2, 1, 'C4'],
    [1, 12, 'E5'],
    [5, 3, 'C3'],
  ])('corda %i, casa %i = %s', (corda, casa, nome) => {
    expect(nomeNaPosicao({ corda, casa })).toBe(nome);
  });

  it('a 5ª casa de uma corda é a corda solta seguinte (exceto Sol→Si)', () => {
    expect(midiNaPosicao({ corda: 6, casa: 5 })).toBe(midiNaPosicao({ corda: 5, casa: 0 }));
    expect(midiNaPosicao({ corda: 3, casa: 4 })).toBe(midiNaPosicao({ corda: 2, casa: 0 }));
  });

  it('aceita outra afinação (Drop D)', () => {
    expect(nomeNaPosicao({ corda: 6, casa: 0 }, [38, 45, 50, 55, 59, 64])).toBe('D2');
  });

  it.each([
    [0, 0],
    [7, 0],
    [1.5, 0],
  ])('rejeita corda %f', (corda, casa) => {
    expect(() => midiNaPosicao({ corda, casa })).toThrow('Corda inválida');
  });

  it.each([-1, 25, 2.5])('rejeita casa %f', (casa) => {
    expect(() => midiNaPosicao({ corda: 1, casa })).toThrow('Casa inválida');
  });
});
