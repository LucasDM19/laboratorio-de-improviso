import { describe, expect, it } from 'vitest';
import {
  avaliarOuvido,
  ehAcorde,
  gerarPerguntasOuvido,
  INTERVALOS_POR_NIVEL,
  nomeDaResposta,
  notaDePartida,
  notasDaPergunta,
  type PerguntaOuvido,
  respostaPorNotaTocada,
} from './ouvido';

const intervalo = (resposta: string, grave = 57): PerguntaOuvido => ({
  tipo: 'intervalo-melodico',
  grave,
  resposta,
  opcoes: INTERVALOS_POR_NIVEL[2],
});
const triade = (resposta: 'maior' | 'menor' | 'diminuto' | 'aumentado'): PerguntaOuvido => ({
  tipo: 'triades',
  raiz: 48,
  resposta,
  opcoes: ['maior', 'menor', 'diminuto', 'aumentado'],
});

describe('gerarPerguntasOuvido', () => {
  it('é determinístico e respeita o nível e a região', () => {
    const a = gerarPerguntasOuvido('intervalo-melodico', 30, 9, 1);
    expect(a).toEqual(gerarPerguntasOuvido('intervalo-melodico', 30, 9, 1));
    for (const p of a) {
      if (ehAcorde(p)) throw new Error('tipo errado');
      expect(INTERVALOS_POR_NIVEL[1]).toContain(p.resposta);
      expect(p.grave).toBeGreaterThanOrEqual(48);
      expect(p.grave).toBeLessThanOrEqual(64);
    }
  });

  it('gera tríades e tétrades com as opções certas', () => {
    const [t] = gerarPerguntasOuvido('tetrades', 1, 2);
    expect(t?.opcoes).toEqual(['7', 'maj7', 'm7', 'm7b5']);
    const [h] = gerarPerguntasOuvido('intervalo-harmonico', 1, 2, 3);
    expect(h?.opcoes).toHaveLength(12);
  });
});

describe('notasDaPergunta', () => {
  it('toca grave e agudo no intervalo', () => {
    expect(notasDaPergunta(intervalo('5P', 48))).toEqual([48, 55]);
    expect(notasDaPergunta(intervalo('8P', 48))).toEqual([48, 60]);
  });
  it('monta o acorde a partir da raiz', () => {
    expect(notasDaPergunta(triade('menor'))).toEqual([48, 51, 55]);
    expect(notasDaPergunta({ tipo: 'tetrades', raiz: 50, resposta: 'm7b5', opcoes: [] })).toEqual([
      50, 53, 56, 60,
    ]);
  });
});

describe('avaliarOuvido', () => {
  it('confirma o acerto com a dica de reconhecimento', () => {
    expect(avaliarOuvido(intervalo('4P'), '4P')).toEqual({
      acerto: true,
      explicacao:
        'Isso, 4ª justa! Ele soa como um chamado, como a "Marcha nupcial" (lá vem a noiva).',
    });
    expect(avaliarOuvido(triade('maior'), 'maior').explicacao).toBe(
      'Isso, acorde maior! Ele soa alegre e estável (3ª maior + 3ª menor).',
    );
  });
  it('explica o erro de intervalo, mais largo ou mais estreito', () => {
    expect(avaliarOuvido(intervalo('3M'), '3m').explicacao).toBe(
      'Você respondeu 3ª menor, mas era 3ª maior: soa aberto e alegre, como o começo de "Oh! When the Saints". Você ouviu mais estreito do que era (1 semitom a menos).',
    );
    expect(avaliarOuvido(intervalo('5P'), '8P').explicacao).toContain(
      'mais largo do que era (5 semitons a mais)',
    );
  });
  it('explica o erro de acorde', () => {
    expect(avaliarOuvido(triade('aumentado'), 'maior')).toEqual({
      acerto: false,
      explicacao:
        'Você respondeu acorde maior, mas era acorde aumentado: soa suspenso, de sonho, sem lugar para pousar (duas 3ªs maiores).',
    });
  });
});

describe('respostaPorNotaTocada', () => {
  it('converte a nota tocada no intervalo, em qualquer oitava', () => {
    const p = intervalo('5P', 57); // Lá3
    expect(respostaPorNotaTocada(p, 64)).toBe('5P'); // Mi4
    expect(respostaPorNotaTocada(p, 52)).toBe('5P'); // Mi3, oitava abaixo
    expect(respostaPorNotaTocada(p, 69)).toBe('8P'); // Lá4
    expect(respostaPorNotaTocada(p, 58)).toBeNull(); // 2ª menor não é opção no nível 2
  });
  it('não se aplica a acordes', () => {
    expect(respostaPorNotaTocada(triade('maior'), 52)).toBeNull();
  });
});

describe('auxiliares', () => {
  it('nomeia respostas e a nota de partida', () => {
    expect(nomeDaResposta(intervalo('4A'), '4A')).toBe('trítono');
    expect(nomeDaResposta(triade('menor'), 'm7')).toBe('acorde menor com sétima');
    expect(notaDePartida(intervalo('3M', 57))).toBe('Lá (A3)');
    expect(notaDePartida(triade('maior'))).toBe('Dó (C3)');
  });
});
