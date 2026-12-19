import { Note } from 'tonal';
import { describe, expect, it } from 'vitest';
import { eventosDoPasso, voicing, voicingDominante } from './padroes';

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

describe('voicing', () => {
  it('tríade maior e menor completas', () => {
    expect(
      voicing({ raiz: 'G', tipo: '' })
        .map((n) => Note.pitchClass(n))
        .sort(),
    ).toEqual(['B', 'D', 'G']);
    expect(
      voicing({ raiz: 'E', tipo: 'm' })
        .map((n) => Note.pitchClass(n))
        .sort(),
    ).toEqual(['B', 'E', 'G']);
  });

  it('tétrade sem a fundamental (o baixo já toca)', () => {
    expect(
      voicing({ raiz: 'C', tipo: 'maj7' })
        .map((n) => Note.pitchClass(n))
        .sort(),
    ).toEqual(['B', 'E', 'G']);
    expect(
      voicing({ raiz: 'D', tipo: 'm7' })
        .map((n) => Note.pitchClass(n))
        .sort(),
    ).toEqual(['A', 'C', 'F']);
  });

  it('dominante igual ao do blues, e tudo na região média e em ordem', () => {
    expect(voicing({ raiz: 'A', tipo: '7' })).toEqual(voicingDominante('A'));
    for (const tipo of ['', 'm', 'maj7', 'm7']) {
      const v = voicing({ raiz: 'F#', tipo }).map((n) => Note.midi(n) ?? 0);
      expect(Math.min(...v)).toBeGreaterThanOrEqual(52);
      expect(Math.max(...v)).toBeLessThanOrEqual(74);
      expect([...v].sort((a, b) => a - b)).toEqual(v);
    }
  });

  it('rejeita acorde inválido', () => {
    expect(() => voicing({ raiz: 'H', tipo: 'm' })).toThrow('Acorde inválido');
    expect(() => voicing({ raiz: 'C', tipo: 'xyz' })).toThrow('Acorde inválido');
  });
});

describe('estilos', () => {
  const compasso = (estilo: 'blues' | 'rock' | 'bossa', tipo = '', inicio = 0) =>
    Array.from({ length: 8 }, (_, i) => eventosDoPasso(inicio + i, { raiz: 'C', tipo }, estilo));
  const onde = (lista: boolean[]) => lista.flatMap((v, i) => (v ? [i] : []));

  it('blues em acorde menor usa a 3ª menor no boogie', () => {
    expect(compasso('blues', 'm7')[1]?.baixo).toBe('Eb1');
  });

  it('rock: bumbo 1, "e" do 2 e 3; caixa 2 e 4; acordes em 3+3+2', () => {
    const r = compasso('rock');
    expect(onde(r.map((e) => e.bumbo))).toEqual([0, 3, 4]);
    expect(onde(r.map((e) => e.caixa))).toEqual([2, 6]);
    expect(onde(r.map((e) => e.acorde.length > 0))).toEqual([0, 3, 6]);
    expect(r.map((e) => e.baixo)).toEqual(['C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'C2', 'G2']);
    expect(r.every((e) => e.chimbal > 0 && e.chocalho === 0)).toBe(true);
  });

  it('bossa: aro em clave de dois compassos, chocalho no lugar do chimbal', () => {
    const a = compasso('bossa', 'maj7');
    const b = compasso('bossa', 'maj7', 8);
    expect(onde(a.map((e) => e.aro))).toEqual([0, 3, 6]);
    expect(onde(b.map((e) => e.aro))).toEqual([2, 4]);
    expect(onde(b.map((e) => e.acorde.length > 0))).toEqual([1, 4]);
    expect(a.every((e) => e.chocalho > 0 && e.chimbal === 0 && !e.caixa)).toBe(true);
    expect(a.map((e) => e.baixo)).toEqual(['C2', null, null, 'G2', 'G2', null, null, null]);
  });
});
