import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import texto from '../../content/licoes.yaml?raw';
import { LICOES, licao, SchemaLicoes } from './licoes';
import { MISSOES } from './missoes';

const dados = () => parse(texto) as { licoes: Record<string, unknown>[] };

describe('lições da trilha', () => {
  it('pelo menos 15 lições nos níveis 1 a 3, e pelo menos 12 missões', () => {
    expect(LICOES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(LICOES.map((l) => l.nivel))).toEqual(new Set([1, 2, 3]));
    for (const n of [1, 2, 3]) {
      expect(LICOES.filter((l) => l.nivel === n).length).toBeGreaterThanOrEqual(5);
    }
    expect(MISSOES.length).toBeGreaterThanOrEqual(12);
  });

  it('usa os três tipos de prática', () => {
    expect(new Set(LICOES.map((l) => l.pratica.tipo))).toEqual(new Set(['braco', 'ouvido', 'jam']));
  });

  it('acha lição pelo id e falha alto para id inexistente', () => {
    expect(licao('pentatonica-menor').pratica).toEqual({
      tipo: 'jam',
      missao: 'pentatonica-menor-blues-a',
    });
    expect(() => licao('nao-existe')).toThrow(/inexistente/);
  });

  it('rejeita id repetido, fonte ou missão inexistente e níveis fora de ordem', () => {
    const { licoes } = dados();
    const [a, b] = licoes as [Record<string, unknown>, Record<string, unknown>];
    const valido = (ls: unknown[]) => SchemaLicoes.safeParse({ licoes: ls }).success;
    expect(valido([a, b])).toBe(true);
    expect(valido([a, a])).toBe(false);
    expect(valido([{ ...a, fonte: 'nao-existe' }])).toBe(false);
    expect(valido([{ ...a, pratica: { tipo: 'jam', missao: 'nao-existe' } }])).toBe(false);
    expect(valido([{ ...a, nivel: 2 }, b])).toBe(false);
  });
});
