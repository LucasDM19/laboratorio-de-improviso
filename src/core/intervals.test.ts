import { describe, expect, it } from 'vitest';
import { intervalBetween } from './intervals';

describe('intervalBetween', () => {
  it.each([
    ['A', 'C#', '3ª maior', 4],
    ['A', 'C', '3ª menor', 3],
    ['C', 'G', '5ª justa', 7],
    ['C', 'C', '1ª justa', 0],
    ['G', 'F', '7ª menor', 10],
    ['F', 'B', '4ª aumentada', 6],
    ['A', 'Db', '4ª diminuta', 4],
  ])('%s → %s = %s (%i semitons)', (de, para, nome, semitons) => {
    const r = intervalBetween(de, para);
    expect(r.nomePt).toBe(nome);
    expect(r.semitons).toBe(semitons);
  });

  it('ignora a oitava das notas e devolve sempre o intervalo ascendente simples', () => {
    expect(intervalBetween('E4', 'G2').nomePt).toBe('3ª menor');
  });

  it('distingue enarmônicos pela grafia', () => {
    expect(intervalBetween('C', 'D#').nomePt).toBe('2ª aumentada');
    expect(intervalBetween('C', 'Eb').nomePt).toBe('3ª menor');
  });

  it('rejeita qualidades fora do vocabulário do curso (dobradas)', () => {
    expect(() => intervalBetween('Cb', 'G#')).toThrow('Qualidade não suportada');
  });

  it('rejeita notas inválidas', () => {
    expect(() => intervalBetween('H', 'C')).toThrow('Nota inválida');
  });
});
