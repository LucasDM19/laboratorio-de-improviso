import { describe, expect, it } from 'vitest';
import { blues12, progressaoDoEstilo } from '../core';
import { alvosDoCompasso, grauNoAcorde, posicaoNaForma, registrarNota, resumirJam } from './jam';

const blues = blues12('A');
const bossa = progressaoDoEstilo('bossa', 'C');

describe('alvosDoCompasso', () => {
  it('notas e graus do acorde da vez', () => {
    expect(alvosDoCompasso({ raiz: 'A', tipo: '7' })).toMatchObject({
      notas: ['A', 'C#', 'E', 'G'],
      graus: ['1', '3', '5', 'b7'],
    });
    expect(alvosDoCompasso({ raiz: 'E', tipo: 'm' }).graus).toEqual(['1', 'b3', '5']);
    expect(alvosDoCompasso({ raiz: 'C', tipo: 'maj7' }).notas).toEqual(['C', 'E', 'G', 'B']);
  });

  it('rejeita tipo desconhecido', () => {
    expect(() => alvosDoCompasso({ raiz: 'C', tipo: '13sus' })).toThrow('não suportado');
  });
});

describe('posicaoNaForma', () => {
  it('compasso, batida e volta', () => {
    expect(posicaoNaForma(0, 12)).toEqual({ indice: 0, batida: 0, volta: 1 });
    expect(posicaoNaForma(17.5, 12)).toEqual({ indice: 4, batida: 1.5, volta: 1 });
    expect(posicaoNaForma(48, 12)).toEqual({ indice: 0, batida: 0, volta: 2 });
    expect(posicaoNaForma(-3, 8)).toEqual({ indice: 0, batida: 0, volta: 1 });
  });

  it('rejeita progressão vazia', () => {
    expect(() => posicaoNaForma(1, 0)).toThrow('vazia');
  });
});

describe('grauNoAcorde', () => {
  it('notas do acorde usam o grau do acorde', () => {
    expect(grauNoAcorde(61, { raiz: 'A', tipo: '7' })).toBe('3'); // C#4
    expect(grauNoAcorde(67, { raiz: 'A', tipo: '7' })).toBe('b7'); // G4
  });

  it('notas de fora com a grafia usual', () => {
    expect(grauNoAcorde(60, { raiz: 'A', tipo: '7' })).toBe('b3'); // C sobre A7: a "blue note"
    expect(grauNoAcorde(62, { raiz: 'A', tipo: '7' })).toBe('4');
    expect(grauNoAcorde(63, { raiz: 'A', tipo: '7' })).toBe('#4');
    expect(grauNoAcorde(71, { raiz: 'A', tipo: '7' })).toBe('2');
  });
});

describe('registrarNota', () => {
  it('sabe em que compasso, acorde e grau a nota caiu', () => {
    // Batida 17: compasso 5 (índice 4) do blues em Lá, D7. Fá#4 = 3ª de D7.
    const n = registrarNota(66, 9000, 17, blues);
    expect(n).toMatchObject({
      nome: 'F#4',
      indice: 4,
      volta: 1,
      batida: 1,
      cifra: 'D7',
      grau: '3',
      doAcorde: true,
    });
  });

  it('nota fora do acorde', () => {
    const n = registrarNota(65, 0, 9, bossa); // batida 9 = compasso 3 (Dm7); Fá é a b3
    expect(n.cifra).toBe('Dm7');
    expect(n.doAcorde).toBe(true);
    const fora = registrarNota(64, 0, 9, bossa); // E4 sobre Dm7 = 9ª (2)
    expect(fora).toMatchObject({ grau: '2', doAcorde: false });
  });

  it('sem base tocando, usa o primeiro compasso', () => {
    expect(registrarNota(69, 0, null, blues)).toMatchObject({ indice: 0, cifra: 'A7', grau: '1' });
  });
});

describe('resumirJam', () => {
  it('conta notas do acorde e ordena os graus mais tocados', () => {
    const notas = [69, 61, 61, 60, 64].map((m, i) => registrarNota(m, i * 100, 0, blues));
    const r = resumirJam(notas);
    expect(r.notas).toBe(5);
    expect(r.fracaoDoAcorde).toBeCloseTo(4 / 5);
    expect(r.grausMaisTocados[0]).toEqual({ grau: '3', vezes: 2 });
    expect(r.grausMaisTocados.map((g) => g.grau)).toEqual(['3', '1', 'b3', '5']);
  });

  it('sem notas', () => {
    expect(resumirJam([])).toEqual({ notas: 0, fracaoDoAcorde: null, grausMaisTocados: [] });
  });
});
