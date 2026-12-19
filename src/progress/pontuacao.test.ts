import { describe, expect, it } from 'vitest';
import {
  diaLocal,
  habilidadeDoExercicio,
  nivelDoXp,
  resumirProgresso,
  sequenciaDeDias,
  xpDaTentativa,
} from './pontuacao';

const DIA = 86_400_000;
const BRASILIA = 180; // getTimezoneOffset() em UTC−3
// Meio-dia em Brasília do dia `n` (contado a partir de 1970).
const dia = (n: number) => n * DIA + 15 * 3_600_000;

describe('XP e níveis', () => {
  it('acerto vale mais que erro, mas errar também conta', () => {
    expect(xpDaTentativa({ acerto: true, exercicio: 'braco:nota' })).toBe(10);
    expect(xpDaTentativa({ acerto: false, exercicio: 'braco:nota' })).toBe(3);
    expect(xpDaTentativa({ acerto: true, exercicio: 'jam:escala' })).toBe(40);
    expect(xpDaTentativa({ acerto: false, exercicio: 'jam:motivo' })).toBe(15);
    expect(xpDaTentativa({ acerto: true, exercicio: 'licao' })).toBe(25);
    expect(xpDaTentativa({ acerto: false, exercicio: 'licao' })).toBe(0);
  });
  it('nível n exige 100·n XP', () => {
    expect(nivelDoXp(0)).toEqual({ nivel: 1, xpNoNivel: 0, xpDoNivel: 100 });
    expect(nivelDoXp(99)).toEqual({ nivel: 1, xpNoNivel: 99, xpDoNivel: 100 });
    expect(nivelDoXp(100)).toEqual({ nivel: 2, xpNoNivel: 0, xpDoNivel: 200 });
    expect(nivelDoXp(650)).toEqual({ nivel: 4, xpNoNivel: 50, xpDoNivel: 400 });
    expect(nivelDoXp(-5).nivel).toBe(1);
  });
  it('mapeia exercícios em habilidades', () => {
    expect(habilidadeDoExercicio('braco:nota')).toBe('braco');
    expect(habilidadeDoExercicio('ouvido:intervalo-harmonico')).toBe('intervalos');
    expect(habilidadeDoExercicio('braco:intervalo')).toBe('intervalos');
    expect(habilidadeDoExercicio('ouvido:tetrades')).toBe('acordes');
    expect(habilidadeDoExercicio('braco:arpejo')).toBe('acordes');
    expect(habilidadeDoExercicio('teste:microfone')).toBeNull();
    expect(habilidadeDoExercicio('jam:escala')).toBe('escalas');
    expect(habilidadeDoExercicio('jam:terca-na-troca')).toBe('notas-alvo');
    expect(habilidadeDoExercicio('jam:final-de-frase')).toBe('frase');
    expect(habilidadeDoExercicio('jam:espaco')).toBe('frase');
    expect(habilidadeDoExercicio('jam:motivo')).toBe('ritmo');
  });
});

describe('dia local', () => {
  it('usa o fuso: 23h em Brasília ainda é o mesmo dia', () => {
    const vinteETresHoras = 10 * DIA + (23 + 3) * 3_600_000; // 23h BRT = 02h UTC do dia seguinte
    expect(diaLocal(vinteETresHoras, BRASILIA)).toBe(10);
    expect(diaLocal(vinteETresHoras, 0)).toBe(11);
  });
});

describe('sequência de dias', () => {
  it('conta dias seguidos até hoje', () => {
    expect(sequenciaDeDias([dia(8), dia(9), dia(10)], dia(10), BRASILIA)).toEqual({
      dias: 3,
      praticouHoje: true,
      congelados: 0,
    });
  });
  it('se ainda não praticou hoje, a sequência continua viva até ontem', () => {
    expect(sequenciaDeDias([dia(8), dia(9)], dia(10), BRASILIA)).toMatchObject({
      dias: 2,
      praticouHoje: false,
    });
  });
  it('um dia perdido é perdoado (congelado); dois seguidos zeram', () => {
    expect(sequenciaDeDias([dia(6), dia(7), dia(9), dia(10)], dia(10), BRASILIA)).toEqual({
      dias: 4,
      praticouHoje: true,
      congelados: 1,
    });
    expect(sequenciaDeDias([dia(6), dia(7), dia(10)], dia(10), BRASILIA).dias).toBe(1);
  });
  it('só um perdão a cada 7 dias', () => {
    // perdidos: 9 e 6 (3 dias de distância) → só o 9 é perdoado
    const datas = [4, 5, 7, 8, 10].map(dia);
    expect(sequenciaDeDias(datas, dia(10), BRASILIA)).toMatchObject({ dias: 3, congelados: 1 });
    // perdidos: 9 e 1 (8 dias de distância) → ambos perdoados
    const longe = [0, 2, 3, 4, 5, 6, 7, 8, 10].map(dia);
    expect(sequenciaDeDias(longe, dia(10), BRASILIA)).toMatchObject({ dias: 9, congelados: 2 });
  });
  it('sem prática nenhuma, zero', () => {
    expect(sequenciaDeDias([], dia(10), BRASILIA)).toEqual({
      dias: 0,
      praticouHoje: false,
      congelados: 0,
    });
    expect(sequenciaDeDias([dia(3)], dia(10), BRASILIA).dias).toBe(0);
  });
});

describe('resumirProgresso', () => {
  const t = (exercicio: string, alvo: string, acerto: boolean, n: number) => ({
    exercicio,
    alvo,
    acerto,
    data: dia(n),
  });
  it('soma XP por habilidade, domínio pelas caixas e ignora o que não é exercício', () => {
    const r = resumirProgresso(
      [
        t('braco:nota', 'G', true, 9),
        t('braco:nota', 'G', true, 10),
        t('braco:nota', 'A', false, 10),
        t('ouvido:triades', 'menor', true, 10),
        t('teste:microfone', 'A2', true, 10),
      ],
      dia(10),
      BRASILIA,
    );
    expect(r.xpTotal).toBe(10 + 10 + 3 + 10);
    expect(r.xpHoje).toBe(10 + 3 + 10);
    expect(r.sequencia).toMatchObject({ dias: 2, praticouHoje: true });
    const braco = r.habilidades.find((h) => h.habilidade === 'braco');
    // G na caixa 3 (2 acertos) e A na caixa 1: domínio = ((3-1)/4 + 0) / 2 = 0,25
    expect(braco).toMatchObject({ xp: 23, tentativas: 3, itensVistos: 2, dominio: 0.25 });
    expect(r.habilidades.find((h) => h.habilidade === 'ritmo')).toMatchObject({
      xp: 0,
      dominio: 0,
    });
    expect(r.habilidades).toHaveLength(7);
  });

  it('lição concluída conta no XP total e na sequência, sem ser de uma habilidade', () => {
    const r = resumirProgresso([t('licao', 'pentatonica-menor', true, 10)], dia(10), BRASILIA);
    expect(r.xpTotal).toBe(25);
    expect(r.sequencia).toMatchObject({ dias: 1, praticouHoje: true });
    expect(r.habilidades.every((h) => h.xp === 0)).toBe(true);
  });
});
