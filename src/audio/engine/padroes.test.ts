import { Note } from 'tonal';
import { describe, expect, it } from 'vitest';
import { eventosDoPasso, voicingDominante } from './padroes';

describe('eventosDoPasso', () => {
  it('bumbo nos tempos 1 e 3, caixa nos tempos 2 e 4', () => {
    const passos = Array.from({ length: 8 }, (_, i) => eventosDoPasso(i, 'A'));
    expect(passos.map((e) => e.bumbo)).toEqual([
      true,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
    expect(passos.map((e) => e.caixa)).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it('nota fantasma da caixa só no último contratempo do compasso', () => {
    const fantasmas = Array.from({ length: 16 }, (_, i) => eventosDoPasso(i, 'A').fantasma);
    expect(fantasmas.flatMap((f, i) => (f ? [i] : []))).toEqual([7, 15]);
  });

  it('chimbal mais forte nos tempos que nos contratempos', () => {
    expect(eventosDoPasso(0, 'A').chimbal).toBeGreaterThan(eventosDoPasso(1, 'A').chimbal);
  });

  it('baixo faz o boogie 1-3-5-6-b7-6-5-3', () => {
    const baixo = Array.from({ length: 8 }, (_, i) => eventosDoPasso(i, 'A').baixo);
    expect(baixo).toEqual(['A1', 'C#2', 'E2', 'F#2', 'G2', 'F#2', 'E2', 'C#2']);
  });

  it('acorde só nos tempos 2 e 4', () => {
    const comAcorde = Array.from({ length: 8 }, (_, i) => eventosDoPasso(i, 'D').acorde.length > 0);
    expect(comAcorde).toEqual([false, false, true, false, false, false, true, false]);
  });

  it('passos além do compasso e negativos dão a volta', () => {
    expect(eventosDoPasso(9, 'A')).toEqual(eventosDoPasso(1, 'A'));
    expect(eventosDoPasso(-1, 'A')).toEqual(eventosDoPasso(7, 'A'));
  });
});

describe('voicingDominante', () => {
  it('usa 3ª, 7ª menor e 9ª do acorde', () => {
    expect(voicingDominante('A').map((n) => Note.pitchClass(n))).toEqual(['C#', 'G', 'B']);
  });

  it('fica na região média em todos os tons', () => {
    for (const raiz of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
      for (const n of voicingDominante(raiz)) {
        const midi = Note.midi(n) ?? 0;
        expect(midi).toBeGreaterThanOrEqual(52);
        expect(midi).toBeLessThanOrEqual(74);
      }
    }
  });

  it('rejeita raiz inválida', () => {
    expect(() => voicingDominante('H')).toThrow('Acorde inválido');
  });
});
