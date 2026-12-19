import { describe, expect, it } from 'vitest';
import { nivelDoDiagnostico, posicionar } from './diagnostico';

describe('posicionar', () => {
  it('nível 1 quando ainda erra notas ou não acompanha a troca', () => {
    expect(posicionar({ braco: 0.5, ouvido: 1, jam: true })).toMatchObject({
      nivel: 1,
      explicacao: expect.stringContaining('você achou 50% das notas'),
    });
    expect(posicionar({ braco: 1, ouvido: 1, jam: false })).toMatchObject({
      nivel: 1,
      explicacao: expect.stringContaining('a troca de A7 para D7 ainda não saiu'),
    });
  });

  it('nível 2 com braço bom e a troca cumprida', () => {
    const p = posicionar({ braco: 0.75, ouvido: 0.5, jam: true });
    expect(p.nivel).toBe(2);
    expect(p.explicacao).toMatch(/treina o ouvido/);
    expect(posicionar({ braco: 0.75, ouvido: 1, jam: true }).explicacao).not.toMatch(/ouvido/);
  });

  it('nível 3 com braço e ouvido fortes', () => {
    expect(posicionar({ braco: 0.875, ouvido: 0.75, jam: true })).toMatchObject({
      nivel: 3,
      explicacao: expect.stringContaining('88% das notas'),
    });
  });
});

describe('nivelDoDiagnostico', () => {
  const t = (alvo: string, data: number, exercicio = 'diagnostico') => ({ exercicio, alvo, data });
  it('o mais recente vale; sem diagnóstico, null', () => {
    expect(nivelDoDiagnostico([])).toBeNull();
    expect(nivelDoDiagnostico([t('2', 1), t('3', 5), t('1', 3)])).toBe(3);
    expect(nivelDoDiagnostico([t('2', 1, 'licao')])).toBeNull();
    expect(nivelDoDiagnostico([t('7', 1)])).toBeNull();
  });
});
