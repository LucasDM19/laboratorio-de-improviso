import { describe, expect, it } from 'vitest';
import { nivelDeIntervalos, planejarSessao } from './sessao';

const DIA = 86_400_000;
const t = (exercicio: string, acerto: boolean, i: number) => ({
  exercicio,
  alvo: 'x',
  acerto,
  data: i * 1000,
});

describe('nivelDeIntervalos', () => {
  it('começa no 1 e sobe com bons resultados', () => {
    expect(nivelDeIntervalos([])).toBe(1);
    const vinteBoas = Array.from({ length: 20 }, (_, i) =>
      t('ouvido:intervalo-melodico', i % 10 !== 0, i),
    );
    expect(nivelDeIntervalos(vinteBoas)).toBe(2); // 90%
    const ruins = Array.from({ length: 20 }, (_, i) =>
      t('ouvido:intervalo-melodico', i % 2 === 0, i),
    );
    expect(nivelDeIntervalos(ruins)).toBe(1);
    const quarenta = Array.from({ length: 40 }, (_, i) =>
      t('ouvido:intervalo-melodico', i % 20 !== 0, i),
    );
    expect(nivelDeIntervalos(quarenta)).toBe(3); // 95%
    expect(
      nivelDeIntervalos(Array.from({ length: 20 }, (_, i) => t('ouvido:triades', true, i))),
    ).toBe(1);
  });
});

describe('planejarSessao', () => {
  it('sem histórico: duas etapas de notas no braço e intervalos nível 1', () => {
    const etapas = planejarSessao([], 0, 0);
    expect(etapas.map((e) => [e.modulo, e.tipo])).toEqual([
      ['braco', 'nota'],
      ['braco', 'nota'],
      ['ouvido', 'intervalo-melodico'],
    ]);
    expect(etapas[2]).toMatchObject({ nivel: 1, quantidade: 6 });
    expect(etapas[0]?.titulo).toBe('Aquecimento: achar notas na região aberta');
  });

  it('a região muda a cada dia', () => {
    const regioes = [0, 1, 2, 3, 4].map((d) => {
      const [e] = planejarSessao([], d * DIA, 0);
      return e?.modulo === 'braco' ? e.regiao : null;
    });
    expect(regioes).toEqual(['aberta', 'v', 'vii', 'agudo', 'aberta']);
  });

  it('com braço no nível 2, alterna intervalos e arpejos', () => {
    const historico = Array.from({ length: 12 }, (_, i) => t('braco:nota', true, i)); // 120 XP
    expect(planejarSessao(historico, 0, 0)[1]?.tipo).toBe('intervalo');
    expect(planejarSessao(historico, DIA, 0)[1]?.tipo).toBe('arpejo');
  });

  it('com intervalos no nível 3, alterna o ouvido com tríades', () => {
    const historico = Array.from({ length: 40 }, (_, i) => t('ouvido:intervalo-melodico', true, i));
    expect(planejarSessao(historico, DIA, 0)[2]).toMatchObject({
      tipo: 'triades',
      titulo: 'Ouvido: tríades',
    });
    expect(planejarSessao(historico, 0, 0)[2]).toMatchObject({
      tipo: 'intervalo-melodico',
      nivel: 3,
    });
  });
});
