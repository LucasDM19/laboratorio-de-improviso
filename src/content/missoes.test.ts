import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import texto from '../../content/missoes.yaml?raw';
import { MISSOES, missao, SchemaMissoes } from './missoes';

describe('missões', () => {
  it('o arquivo é válido e cobre os níveis 1 a 3 e os três estilos', () => {
    expect(MISSOES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(MISSOES.map((m) => m.nivel))).toEqual(new Set([1, 2, 3]));
    expect(new Set(MISSOES.map((m) => m.estilo))).toEqual(new Set(['blues', 'rock', 'bossa']));
  });

  it('acha missão pelo id e falha alto para id inexistente', () => {
    expect(missao('espaco-blues-e').criterio.tipo).toBe('espaco');
    expect(() => missao('nao-existe')).toThrow(/inexistente/);
  });

  it('rejeita ids repetidos, tom fora da lista e critério desconhecido', () => {
    const dados = parse(texto) as { missoes: Record<string, unknown>[] };
    const primeira = dados.missoes[0] as Record<string, unknown>;
    expect(SchemaMissoes.safeParse({ missoes: [primeira, primeira] }).success).toBe(false);
    expect(SchemaMissoes.safeParse({ missoes: [{ ...primeira, tom: 'H' }] }).success).toBe(false);
    expect(
      SchemaMissoes.safeParse({ missoes: [{ ...primeira, criterio: { tipo: 'voar' } }] }).success,
    ).toBe(false);
  });

  it('degrau padrão é a forma completa; andamento precisa subir', () => {
    expect(missao('espaco-blues-e').degrau).toBe('completa');
    expect(missao('nota-comum-a7-d7')).toMatchObject({
      degrau: 'dois-acordes',
      andamento: { inicial: 60, alvo: 90, passo: 4 },
    });
    const dados = parse(texto) as { missoes: Record<string, unknown>[] };
    const primeira = dados.missoes[0] as Record<string, unknown>;
    expect(
      SchemaMissoes.safeParse({ missoes: [{ ...primeira, andamento: { inicial: 90, alvo: 60 } }] })
        .success,
    ).toBe(false);
  });
});
