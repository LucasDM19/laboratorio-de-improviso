import { describe, expect, it } from 'vitest';
import { acorde, escala, grauDoIntervalo, TIPOS_ACORDE, TIPOS_ESCALA } from './conjuntos';

describe('grauDoIntervalo', () => {
  it.each([
    ['1P', '1'],
    ['2M', '2'],
    ['3m', 'b3'],
    ['3M', '3'],
    ['4P', '4'],
    ['4A', '#4'],
    ['5d', 'b5'],
    ['5P', '5'],
    ['5A', '#5'],
    ['6M', '6'],
    ['7m', 'b7'],
    ['7M', '7'],
    ['7d', 'bb7'],
    ['9m', 'b9'],
    ['9M', '9'],
    ['11A', '#11'],
    ['13M', '13'],
  ])('%s → %s', (i, g) => {
    expect(grauDoIntervalo(i)).toBe(g);
  });

  it('rejeita intervalos inválidos ou não suportados', () => {
    expect(() => grauDoIntervalo('x')).toThrow('Intervalo inválido');
    expect(() => grauDoIntervalo('5AA')).toThrow('Qualidade não suportada');
  });
});

describe('escala', () => {
  it('pentatônica menor de Lá', () => {
    const e = escala('A', 'pentatonica-menor');
    expect(e.nome).toBe('Lá pentatônica menor');
    expect(e.notas).toEqual(['A', 'C', 'D', 'E', 'G']);
    expect(e.graus).toEqual(['1', 'b3', '4', '5', 'b7']);
  });

  it('blues de Lá grafa a blue note como Mi♭', () => {
    const e = escala('A', 'blues');
    expect(e.notas).toEqual(['A', 'C', 'D', 'Eb', 'E', 'G']);
    expect(e.graus).toEqual(['1', 'b3', '4', 'b5', '5', 'b7']);
  });

  it.each([
    ['maior', ['1', '2', '3', '4', '5', '6', '7']],
    ['dorico', ['1', '2', 'b3', '4', '5', '6', 'b7']],
    ['mixolidio', ['1', '2', '3', '4', '5', '6', 'b7']],
    ['menor-harmonica', ['1', '2', 'b3', '4', '5', 'b6', '7']],
  ] as const)('graus da escala %s', (tipo, graus) => {
    expect(escala('C', tipo).graus).toEqual(graus);
  });

  it('todos os tipos geram notas em todas as 12 tônicas usuais', () => {
    const tonicas = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    for (const tipo of Object.keys(TIPOS_ESCALA) as (keyof typeof TIPOS_ESCALA)[]) {
      for (const t of tonicas) {
        const e = escala(t, tipo);
        expect(e.notas.length).toBeGreaterThanOrEqual(5);
        expect(e.graus).toHaveLength(e.notas.length);
        expect(e.notas[0]).toBe(t);
      }
    }
  });

  it('nome em solfejo com acidentes', () => {
    expect(escala('F#', 'maior').nome).toBe('Fá♯ maior');
    expect(escala('Bb', 'dorico').nome).toBe('Si♭ dórico');
  });

  it('rejeita tônica inválida', () => {
    expect(() => escala('H', 'maior')).toThrow('Tônica inválida');
  });
});

describe('acorde', () => {
  it.each([
    ['A', 'maior', 'A', ['A', 'C#', 'E'], ['1', '3', '5']],
    ['A', 'menor', 'Am', ['A', 'C', 'E'], ['1', 'b3', '5']],
    ['E', '7', 'E7', ['E', 'G#', 'B', 'D'], ['1', '3', '5', 'b7']],
    ['D', 'm7', 'Dm7', ['D', 'F', 'A', 'C'], ['1', 'b3', '5', 'b7']],
    ['C', 'maj7', 'Cmaj7', ['C', 'E', 'G', 'B'], ['1', '3', '5', '7']],
    ['B', 'm7b5', 'Bm7b5', ['B', 'D', 'F', 'A'], ['1', 'b3', 'b5', 'b7']],
    ['B', 'dim7', 'Bdim7', ['B', 'D', 'F', 'Ab'], ['1', 'b3', 'b5', 'bb7']],
    ['C', 'aumentado', 'Caug', ['C', 'E', 'G#'], ['1', '3', '#5']],
    ['B', 'diminuto', 'Bdim', ['B', 'D', 'F'], ['1', 'b3', 'b5']],
  ] as const)('%s %s', (raiz, tipo, nome, notas, graus) => {
    const a = acorde(raiz, tipo);
    expect(a.nome).toBe(nome);
    expect(a.notas).toEqual(notas);
    expect(a.graus).toEqual(graus);
  });

  it('todos os tipos de acorde existem no tonal', () => {
    for (const tipo of Object.keys(TIPOS_ACORDE) as (keyof typeof TIPOS_ACORDE)[]) {
      expect(acorde('G', tipo).notas.length).toBeGreaterThanOrEqual(3);
    }
  });
});
