import { describe, expect, it } from 'vitest';
import { MISSOES } from '../content/missoes';
import { missaoDoDia, nivelDeIntervalos, nivelDeMissoes, planejarSessao } from './sessao';

const DIA = 86_400_000;
const t = (exercicio: string, acerto: boolean, i: number) => ({
  exercicio,
  alvo: 'x',
  acerto,
  data: i * 1000,
});

const licaoFeita = (alvo: string) => ({ ...t('licao', true, 0), alvo });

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
  it('sem histórico: notas no braço, intervalos nível 1 e uma missão de jam nível 1', () => {
    const etapas = planejarSessao([], 0, 0);
    expect(etapas.map((e) => [e.modulo, e.tipo])).toEqual([
      ['braco', 'nota'],
      ['braco', 'nota'],
      ['ouvido', 'intervalo-melodico'],
      ['jam', 'missao'],
    ]);
    expect(etapas[3]).toMatchObject({ missao: missaoDoDia([], 0).id });
    expect(missaoDoDia([], 0).nivel).toBe(1);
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
    const comTriades = [...historico, licaoFeita('triades-no-braco')];
    expect(planejarSessao(comTriades, 0, 0)[1]?.tipo).toBe('intervalo');
    expect(planejarSessao(comTriades, DIA, 0)[1]).toMatchObject({
      tipo: 'arpejo',
      acordes: ['maior', 'menor'],
    });
  });

  it('só pede arpejos dos acordes que a trilha já apresentou', () => {
    const historico = Array.from({ length: 12 }, (_, i) => t('braco:nota', true, i));
    const segunda = (...extra: typeof historico) =>
      planejarSessao([...historico, ...extra], DIA, 0)[1];
    expect(segunda()).toMatchObject({ tipo: 'nota', titulo: 'Achar notas na posição VII' });
    expect(segunda()).not.toHaveProperty('acordes');
    // Pular níveis no diagnóstico não apresenta acorde nenhum.
    expect(segunda({ ...t('diagnostico', true, 1), alvo: '3' })?.tipo).toBe('nota');
    expect(segunda({ ...licaoFeita('triades-no-braco'), acerto: false })?.tipo).toBe('nota');
    expect(segunda(licaoFeita('triades-no-braco'), licaoFeita('cifras-e-tetrades'))).toMatchObject({
      acordes: ['maior', 'menor', '7', 'm7', 'maj7'],
    });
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

describe('missões na sessão', () => {
  const cumprir = (alvo: string, acerto = true) => ({
    exercicio: 'jam:escala',
    alvo,
    acerto,
    data: 0,
  });
  const ids = (nivel: number) => MISSOES.filter((m) => m.nivel === nivel).map((m) => m.id);

  it('o nível sobe com 2 missões cumpridas do nível atual', () => {
    const [a, b] = ids(1) as [string, string];
    expect(nivelDeMissoes([cumprir(a)])).toBe(1);
    expect(nivelDeMissoes([cumprir(a), cumprir(a)])).toBe(1);
    expect(nivelDeMissoes([cumprir(a), cumprir(b, false)])).toBe(1);
    expect(nivelDeMissoes([cumprir(a), cumprir(b)])).toBe(2);
    const [c, d] = ids(2) as [string, string];
    expect(nivelDeMissoes([cumprir(a), cumprir(b), cumprir(c), cumprir(d)])).toBe(3);
  });

  it('o diagnóstico inicial pode começar num nível acima', () => {
    const diag = { exercicio: 'diagnostico', alvo: '2', acerto: true, data: 0 };
    expect(nivelDeMissoes([diag])).toBe(2);
    const [c, d] = ids(2) as [string, string];
    expect(nivelDeMissoes([diag, cumprir(c), cumprir(d)])).toBe(3);
  });

  it('prefere as não cumpridas e gira pelo dia', () => {
    const nivel1 = ids(1);
    const [primeira] = nivel1 as [string];
    const restantes = nivel1.filter((id) => id !== primeira);
    for (let dia = 0; dia < 6; dia++) {
      expect(restantes).toContain(missaoDoDia([cumprir(primeira)], dia).id);
    }
    const dias = new Set([0, 1, 2].map((d) => missaoDoDia([], d).id));
    expect(dias.size).toBe(Math.min(3, nivel1.length));
  });

  it('com tudo do nível cumprido, volta a repetir', () => {
    const tudo = MISSOES.map((m) => cumprir(m.id));
    expect(missaoDoDia(tudo, 0).nivel).toBe(3);
    expect(missaoDoDia(tudo, -1).nivel).toBe(3);
  });
});
