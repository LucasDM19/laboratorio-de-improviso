import { describe, expect, it } from 'vitest';
import { frequenciaParaNota, midiParaFrequencia, nomeDoMidi, solfejoDaClasse } from './pitch';

describe('frequenciaParaNota', () => {
  it.each([
    [440, 'A4', 69, 'Lá'],
    [82.41, 'E2', 40, 'Mi'],
    [110, 'A2', 45, 'Lá'],
    [329.63, 'E4', 64, 'Mi'],
    [277.18, 'C#4', 61, 'Dó♯'],
    [1318.51, 'E6', 88, 'Mi'],
  ])('%f Hz → %s', (hz, nome, midi, solfejo) => {
    const n = frequenciaParaNota(hz);
    expect(n.nome).toBe(nome);
    expect(n.midi).toBe(midi);
    expect(n.solfejo).toBe(solfejo);
    expect(Math.abs(n.cents)).toBeLessThanOrEqual(1);
  });

  it('mede o desvio em cents', () => {
    expect(frequenciaParaNota(440 * 2 ** (20 / 1200)).cents).toBe(20);
    expect(frequenciaParaNota(440 * 2 ** (-30 / 1200)).cents).toBe(-30);
  });

  it('arredonda para a nota mais próxima a partir de 50 cents', () => {
    expect(frequenciaParaNota(440 * 2 ** (51 / 1200)).nome).toBe('A#4');
  });

  it('aceita outra referência de Lá', () => {
    expect(frequenciaParaNota(432, 432).cents).toBe(0);
  });

  it.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY])('rejeita %f', (hz) => {
    expect(() => frequenciaParaNota(hz)).toThrow('Frequência inválida');
  });
});

describe('midiParaFrequencia e nomeDoMidi', () => {
  it('são inversas de frequenciaParaNota', () => {
    for (let midi = 40; midi <= 88; midi++) {
      const n = frequenciaParaNota(midiParaFrequencia(midi));
      expect(n.midi).toBe(midi);
      expect(n.nome).toBe(nomeDoMidi(midi));
      expect(n.cents).toBe(0);
    }
  });
});

describe('solfejoDaClasse', () => {
  it('converte bemóis e sustenidos', () => {
    expect(solfejoDaClasse('Bb')).toBe('Si♭');
    expect(solfejoDaClasse('F#')).toBe('Fá♯');
  });
  it('rejeita classe inválida', () => {
    expect(() => solfejoDaClasse('H')).toThrow('inválida');
  });
});
