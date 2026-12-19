import { describe, expect, it } from 'vitest';
import { relatorioDeValidacao, relatorioEmTexto } from './validacao';

const DIA = 86_400_000;
const BRASILIA = 180; // getTimezoneOffset() em Brasília: UTC−3
// 21/12/2026 às 20h em Brasília.
const AGORA = Date.UTC(2026, 11, 21, 23, 0);
const min = 60_000;

const t = (
  exercicio: string,
  acerto: boolean,
  data: number,
  detalhes?: Record<string, unknown>,
) => ({
  exercicio,
  acerto,
  data,
  ...(detalhes ? { detalhes } : {}),
});

describe('relatorioDeValidacao', () => {
  it('dias, sessões, duração e comparação entre a 1ª e a última semana', () => {
    const inicio = AGORA - 20 * DIA; // primeiro dia da janela
    const ts = [
      // Dia 1: uma sessão de 20 min (braço, 50% de acerto) e outra depois de 2 h.
      t('braco:nota', true, inicio),
      t('braco:nota', false, inicio + 20 * min),
      t('ouvido:triades', false, inicio + 140 * min),
      // Missão de frase na 1ª semana: 40%.
      t('jam:final-de-frase', false, inicio + DIA, { pontuacao: 0.4 }),
      // Última semana: 100% de acerto e 80% nas frases.
      t('braco:nota', true, AGORA - DIA),
      t('jam:final-de-frase', true, AGORA - DIA + 5 * min, { pontuacao: 0.8 }),
      t('licao', true, AGORA - DIA + 6 * min),
      // Fora da janela e coisas que não são prática.
      t('braco:nota', true, inicio - DIA),
      t('diagnostico', true, AGORA - 2 * DIA),
    ];
    const r = relatorioDeValidacao(ts, AGORA, BRASILIA);
    expect(r.diasPraticados).toBe(3);
    expect(r.sessoes).toBe(4);
    // 20 min, 1 min (mínimo), 1 min e 6 min: média de 7 min.
    expect(r.minutosPorSessao).toBe(7);
    expect(r.acerto).toEqual({ inicio: 1 / 3, fim: 1 });
    expect(r.frasesNoAcorde).toEqual({ inicio: 0.4, fim: 0.8 });
    expect(r.missoesCumpridas).toBe(1);
    expect(r.licoesConcluidas).toBe(1);

    const texto = relatorioEmTexto(r);
    expect(texto).toContain('relatório de 01/12/2026 a 21/12/2026');
    expect(texto).toContain('Dias com prática: 3 de 21');
    expect(texto).toContain('Sessões: 4, média de 7 min');
    expect(texto).toContain('1ª semana 33%, última semana 100%');
    expect(texto).toContain(
      'Frases terminadas em nota do acorde: 1ª semana 40%, última semana 80%',
    );
  });

  it('sem histórico', () => {
    const r = relatorioDeValidacao([], AGORA, BRASILIA);
    expect(r).toMatchObject({ diasPraticados: 0, sessoes: 0, minutosPorSessao: null });
    expect(relatorioEmTexto(r)).toContain('média de — min');
    expect(relatorioEmTexto(r)).toContain('1ª semana sem dados');
  });

  it('missão sem pontuação nos detalhes usa o acerto', () => {
    const r = relatorioDeValidacao([t('jam:final-de-frase', true, AGORA)], AGORA, BRASILIA);
    expect(r.frasesNoAcorde.fim).toBe(1);
  });
});
