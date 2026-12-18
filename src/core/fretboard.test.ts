import { describe, expect, it } from 'vitest';
import { acorde, escala } from './conjuntos';
import { midiNaPosicao, nomeNaPosicao, posicoesDaClasse, posicoesDoConjunto } from './fretboard';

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

describe('posicoesDaClasse', () => {
  it('acha as 2 posições de Lá em cada corda entre as casas 0 e 12 (com Lá solto)', () => {
    const p = posicoesDaClasse('A');
    // 6ª: 5; 5ª: 0 e 12; 4ª: 7; 3ª: 2; 2ª: 10; 1ª: 5
    expect(p.map((x) => `${x.corda}:${x.casa}`).sort()).toEqual(
      ['1:5', '2:10', '3:2', '4:7', '5:0', '5:12', '6:5'].sort(),
    );
    expect(p.every((x) => x.midi % 12 === 9 && x.classe === 'A')).toBe(true);
  });

  it('respeita a região e aceita enarmônicos', () => {
    // Ré♭ entre as casas 5 e 8 só aparece na 3ª corda, casa 6.
    const p = posicoesDaClasse('Db', { casaMin: 5, casaMax: 8 });
    expect(p.map((x) => `${x.corda}:${x.casa}`)).toEqual(['3:6']);
    expect(p[0]?.classe).toBe('Db');
    expect(posicoesDaClasse('C#', { casaMin: 5, casaMax: 8 })[0]?.classe).toBe('C#');
  });

  it('rejeita região e nota inválidas', () => {
    expect(() => posicoesDaClasse('A', { casaMin: 10, casaMax: 5 })).toThrow('Região inválida');
    expect(() => posicoesDaClasse('A', { casaMax: 30 })).toThrow('Região inválida');
    expect(() => posicoesDaClasse('H')).toThrow('Nota inválida');
  });
});

describe('posicoesDoConjunto', () => {
  it('pentatônica menor de Lá na 5ª posição (casas 5 a 8)', () => {
    const p = posicoesDoConjunto(escala('A', 'pentatonica-menor'), { casaMin: 5, casaMax: 8 });
    const sexta = p.filter((x) => x.corda === 6).map((x) => `${x.casa}${x.grau}`);
    expect(sexta).toEqual(['51', '8b3']);
    const primeira = p.filter((x) => x.corda === 1).map((x) => `${x.casa}${x.grau}`);
    expect(primeira).toEqual(['51', '8b3']);
    expect(p.filter((x) => x.tonica).map((x) => `${x.corda}:${x.casa}`)).toEqual(
      expect.arrayContaining(['6:5', '4:7', '1:5']),
    );
  });

  it('usa a grafia do conjunto (Mi♭ na blues de Lá)', () => {
    const p = posicoesDoConjunto(escala('A', 'blues'), { casaMin: 5, casaMax: 8 });
    expect(p.find((x) => x.corda === 5 && x.casa === 6)).toMatchObject({
      classe: 'Eb',
      grau: 'b5',
    });
  });

  it('arpejo de E7 tem só 1, 3, 5 e b7', () => {
    const p = posicoesDoConjunto(acorde('E', '7'));
    expect(new Set(p.map((x) => x.grau))).toEqual(new Set(['1', '3', '5', 'b7']));
  });
});
