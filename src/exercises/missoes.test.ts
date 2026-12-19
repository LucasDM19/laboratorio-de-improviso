import { describe, expect, it } from 'vitest';
import { type Missao, missao } from '../content/missoes';
import { blues12, progressaoDoEstilo } from '../core';
import { type NotaDaJam, registrarNota } from './jam';
import { avaliarMissao, bpmDaTentativa, frases } from './missoes';

const blues = blues12('A');
const bluesE = blues12('E');
const bossa = progressaoDoEstilo('bossa', 'C');

/** [midi, batidas] → notas registradas na progressão. */
const tocar = (seq: [number, number][], compassos = blues): NotaDaJam[] =>
  seq.map(([m, b]) => registrarNota(m, b * 500, b, compassos));

describe('frases', () => {
  it('separa por pausas de 1,5 tempo e ignora notas fora da base', () => {
    const notas = [
      ...tocar([
        [57, 0],
        [60, 0.5],
        [62, 1],
        [64, 4],
        [67, 4.5],
      ]),
      registrarNota(69, 0, null, blues),
    ];
    const fs = frases(notas);
    expect(fs.map((f) => f.notas.length)).toEqual([3, 2]);
    expect(fs[1]).toMatchObject({ inicio: 4, fim: 4.5 });
  });
});

describe('avaliarMissao', () => {
  it('sem notas: zero e não passa', () => {
    const r = avaliarMissao(missao('pentatonica-menor-blues-a'), [], blues, 96);
    expect(r).toMatchObject({
      pontuacao: 0,
      passou: false,
      explicacao: 'Nenhuma nota registrada.',
    });
  });

  describe('escala', () => {
    const m = missao('pentatonica-menor-blues-a');

    it('tudo na pentatônica passa', () => {
      const r = avaliarMissao(
        m,
        tocar([
          [57, 0],
          [60, 1],
          [62, 2],
          [64, 3],
          [67, 4],
        ]),
        blues,
        96,
      );
      expect(r.pontuacao).toBe(1);
      expect(r.passou).toBe(true);
      expect(r.explicacao).toBe('5 de 5 notas estavam na Lá pentatônica menor (A C D E G).');
      expect(r.sugestao).toBeNull();
    });

    it('nota de fora derruba a pontuação e é apontada', () => {
      const r = avaliarMissao(
        m,
        tocar([
          [57, 0],
          [61, 17],
          [62, 18],
        ]),
        blues,
        96,
      );
      expect(r.pontuacao).toBeCloseTo(2 / 3);
      expect(r.passou).toBe(false);
      expect(r.sugestao).toBe('O C# no compasso 5 ficou de fora da escala.');
    });
  });

  describe('final de frase', () => {
    const m = missao('final-tonica-quinta-blues-a');

    it('conta as frases que terminam em 1 ou 5 do acorde da vez', () => {
      // Frase 1 termina em Lá (1 de A7); frase 2 termina em Dó sobre D7 (b7): errada.
      const r = avaliarMissao(
        m,
        tocar([
          [60, 0],
          [57, 1],
          [62, 16],
          [60, 17],
        ]),
        blues,
        96,
      );
      expect(r.pontuacao).toBe(0.5);
      expect(r.explicacao).toBe('1 de 2 frases terminaram em 1, 5 do acorde da vez.');
      expect(r.sugestao).toBe('A frase do compasso 5 terminou no C, grau b7 de D7.');
    });
  });

  describe('3ª na troca', () => {
    const m = missao('terca-na-troca-blues-a');

    it('confere a 3ª do acorde novo logo depois de cada troca', () => {
      // Até a batida 30 (compasso 8) há trocas nos compassos 5 (D7) e 7 (A7).
      const r = avaliarMissao(
        m,
        tocar([
          [66, 16.5],
          [60, 24],
        ]),
        blues,
        30,
      );
      expect(r.pontuacao).toBe(0.5);
      expect(r.explicacao).toMatch(/em 1 de 2 trocas/);
      expect(r.sugestao).toBe('Na troca para A7 (compasso 7), a 3ª era C#.');
    });

    it('sem nenhuma troca dentro da jam', () => {
      const r = avaliarMissao(m, [], blues, 10);
      expect(r.explicacao).toMatch(/antes da primeira troca/);
      expect(r.passou).toBe(false);
    });

    it('na bossa, a 3ª de cada acorde novo', () => {
      const mb = missao('terca-na-troca-bossa-c');
      // Trocas: Dm7 (batida 8, 3ª F), G7 (12, B), Em7 (16, G).
      const notas = tocar(
        [
          [65, 8.5],
          [71, 12],
          [67, 16.2],
        ],
        bossa,
      );
      const r = avaliarMissao(mb, notas, bossa, 20);
      expect(r.pontuacao).toBe(1);
      expect(r.passou).toBe(true);
    });
  });

  describe('espaço', () => {
    const m = missao('espaco-blues-e');

    it('frases curtas com descanso passam; frase longa é apontada', () => {
      const boas = tocar(
        [
          [52, 0],
          [55, 1],
          [57, 2],
          [52, 12],
          [55, 13],
        ],
        bluesE,
      );
      expect(avaliarMissao(m, boas, bluesE, 48).pontuacao).toBe(1);
      const longa = tocar(
        Array.from({ length: 12 }, (_, i) => [52 + (i % 3), i] as [number, number]),
        bluesE,
      );
      const r = avaliarMissao(m, longa, bluesE, 48);
      expect(r.pontuacao).toBe(0);
      expect(r.sugestao).toBe('A frase que começou no compasso 1 durou 2.8 compassos.');
    });

    it('volta a tocar sem descansar', () => {
      const r = avaliarMissao(
        m,
        tocar(
          [
            [52, 0],
            [55, 1],
            [57, 3],
            [59, 4],
          ],
          bluesE,
        ),
        bluesE,
        48,
      );
      expect(r.pontuacao).toBe(0.5);
      expect(r.sugestao).toMatch(/voltou a tocar cedo demais/);
    });
  });

  describe('motivo', () => {
    const m = missao('motivo-blues-a');

    it('conta repetições do motivo com ritmo novo', () => {
      const notas = tocar([
        [57, 0],
        [60, 0.5],
        [62, 1], // original
        [57, 4],
        [60, 5],
        [62, 5.5], // ritmo novo
        [57, 8],
        [60, 8.5],
        [62, 9], // mesmo ritmo do original
        [57, 12],
        [60, 12.25],
        [62, 13.25], // ritmo novo
        [57, 16],
        [60, 17],
        [62, 18], // ritmo novo
      ]);
      const r = avaliarMissao(m, notas, blues, 72);
      expect(r.pontuacao).toBe(1);
      expect(r.passou).toBe(true);
      expect(r.explicacao).toBe('Motivo A, C, D: 3 repetições com ritmo novo (meta: 3).');
      expect(r.sugestao).toBe(
        'Você repetiu o motivo 1 vez com o mesmo ritmo; mude onde cada nota cai.',
      );
    });

    it('frases curtas demais ou notas diferentes', () => {
      expect(
        avaliarMissao(
          m,
          tocar([
            [57, 0],
            [60, 4],
          ]),
          blues,
          72,
        ).explicacao,
      ).toMatch(/Nenhuma frase teve 3 notas/);
      const r = avaliarMissao(
        m,
        tocar([
          [57, 0],
          [60, 0.5],
          [62, 1],
          [64, 4],
          [67, 4.5],
          [69, 5],
        ]),
        blues,
        72,
      );
      expect(r.pontuacao).toBe(0);
      expect(r.sugestao).toMatch(/mesmas notas do motivo/);
    });
  });

  it('meta exata conta como cumprida', () => {
    const m: Missao = { ...missao('final-tonica-quinta-blues-a'), meta: 0.5 };
    expect(
      avaliarMissao(
        m,
        tocar([
          [57, 0],
          [60, 17],
        ]),
        blues,
        96,
      ).passou,
    ).toBe(true);
  });
});

describe('troca de acordes (issue #47)', () => {
  const dois = progressaoDoEstilo('blues', 'A', { degrau: 'dois-acordes' });

  describe('nota comum', () => {
    const m = missao('nota-comum-a7-d7');

    it('conta a nota comum perto de cada troca, antes ou depois', () => {
      // 2 voltas de 8 compassos: trocas nas batidas 16 (D7), 32 (A7) e 48 (D7).
      const r = avaliarMissao(
        m,
        tocar(
          [
            [69, 14.5], // Lá antes da troca para D7
            [62, 32], // Ré na troca para A7: não é comum
            [57, 49.5], // Lá depois da troca para D7
          ],
          dois,
        ),
        dois,
        64,
      );
      expect(r.pontuacao).toBeCloseTo(2 / 3);
      expect(r.passou).toBe(true);
      expect(r.explicacao).toMatch(/em 2 de 3 trocas/);
      expect(r.sugestao).toBe('Na troca de D7 para A7 (compasso 1), a nota comum era A.');
    });

    it('sem trocas na jam', () => {
      const r = avaliarMissao(m, [], dois, 12);
      expect(r).toMatchObject({ pontuacao: 0, passou: false });
      expect(r.explicacao).toMatch(/antes da primeira troca/);
    });
  });

  describe('uma nota do acorde por compasso', () => {
    const m = missao('dois-acordes-uma-nota');

    it('conta os compassos com pelo menos uma nota do acorde da vez', () => {
      const r = avaliarMissao(
        m,
        tocar(
          [
            [57, 0.5], // Lá no A7
            [61, 4], // Dó# no A7
            [62, 8], // Ré no A7: fora
            [64, 12], // Mi no A7
            [66, 16], // Fá# no D7
          ],
          dois,
        ),
        dois,
        20,
      );
      expect(r.pontuacao).toBe(0.8);
      expect(r.passou).toBe(true);
      expect(r.explicacao).toBe('4 de 5 compassos tiveram pelo menos uma nota do acorde da vez.');
      expect(r.sugestao).toBe('No compasso 3 (A7), faltou uma nota de A C# E G.');
    });

    it('nota um pouco antes do compasso vale para ele, se for do acorde dele', () => {
      const r = avaliarMissao(
        m,
        tocar(
          [
            [57, 3.6], // Lá no fim do compasso 1: vale para o 1 e para o 2 (A7)
            [66, 15.7], // Fá# antes do D7: não é do A7, vale só para o compasso 5
          ],
          dois,
        ),
        dois,
        20,
      );
      expect(r.explicacao).toBe('3 de 5 compassos tiveram pelo menos uma nota do acorde da vez.');
      expect(r.sugestao).toBe('No compasso 3 (A7), faltou uma nota de A C# E G.');
    });

    it('compasso incompleto no fim só conta se teve nota', () => {
      const um = progressaoDoEstilo('blues', 'A', { degrau: 'um-acorde' });
      const r = avaliarMissao(
        missao('um-acorde-a7'),
        tocar(
          [
            [57, 0],
            [57, 4.5],
          ],
          um,
        ),
        um,
        6,
      );
      expect(r.pontuacao).toBe(1);
      expect(r.sugestao).toBeNull();
      const sem = avaliarMissao(missao('um-acorde-a7'), tocar([[57, 0]], um), um, 6);
      expect(sem.pontuacao).toBe(1);
    });

    it('jam vazia antes do primeiro compasso', () => {
      const r = avaliarMissao(m, [], dois, 2);
      expect(r.explicacao).toMatch(/antes do primeiro compasso/);
      expect(r.pontuacao).toBe(0);
    });

    it('sem notas: todos os compassos ficam faltando', () => {
      const r = avaliarMissao(m, [], dois, 8);
      expect(r.pontuacao).toBe(0);
      expect(r.explicacao).toMatch(/^0 de 2 compassos/);
    });
  });

  describe('andamento que sobe', () => {
    const m = missao('nota-comum-a7-d7');
    const t = (acerto: boolean, bpm?: number, alvo = m.id) => ({
      alvo,
      acerto,
      ...(bpm === undefined ? {} : { detalhes: { bpm } }),
    });

    it('começa no inicial e sobe 4 bpm depois do maior andamento cumprido', () => {
      expect(bpmDaTentativa(m, 90, [])).toBe(60);
      expect(bpmDaTentativa(m, 90, [t(false, 60)])).toBe(60);
      expect(bpmDaTentativa(m, 90, [t(true, 60), t(true, 68), t(false, 72)])).toBe(72);
      expect(bpmDaTentativa(m, 90, [t(true, 60, 'outra')])).toBe(60);
      expect(bpmDaTentativa(m, 90, [t(true)])).toBe(60);
    });

    it('não passa do alvo nem fica abaixo do inicial', () => {
      expect(bpmDaTentativa(m, 90, [t(true, 88)])).toBe(90);
      expect(bpmDaTentativa(m, 90, [t(true, 40)])).toBe(60);
    });

    it('missão sem andamento: bpm da missão ou do estilo', () => {
      expect(bpmDaTentativa(missao('espaco-blues-e'), 90, [])).toBe(90);
      expect(bpmDaTentativa({ ...missao('espaco-blues-e'), bpm: 70 }, 90, [])).toBe(70);
    });
  });
});
