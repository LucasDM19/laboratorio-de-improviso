import { describe, expect, it } from 'vitest';
import { blues12, ESTILOS, progressaoDoEstilo, TONS } from './progressao';

const cifras = (tom: string, quickChange = false) =>
  blues12(tom, { quickChange }).map((c) => c.cifra);

describe('blues12', () => {
  it('blues em Lá na forma padrão', () => {
    expect(cifras('A')).toEqual([
      'A7',
      'A7',
      'A7',
      'A7',
      'D7',
      'D7',
      'A7',
      'A7',
      'E7',
      'D7',
      'A7',
      'E7',
    ]);
  });

  it('quick change coloca o IV7 no 2º compasso', () => {
    expect(cifras('A', true).slice(0, 4)).toEqual(['A7', 'D7', 'A7', 'A7']);
  });

  it.each([
    ['E', ['E7', 'A7', 'B7']],
    ['F', ['F7', 'Bb7', 'C7']],
    ['Bb', ['Bb7', 'Eb7', 'F7']],
    ['C#', ['C#7', 'F#7', 'Ab7']],
    ['G', ['G7', 'C7', 'D7']],
  ])('graus I, IV e V em %s', (tom, [i, iv, v]) => {
    const c = cifras(tom);
    expect([c[0], c[4], c[8]]).toEqual([i, iv, v]);
  });

  it('numera os compassos de 1 a 12 e informa o grau', () => {
    const b = blues12('A');
    expect(b.map((c) => c.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(b[8]?.grau).toBe('V7');
  });

  it('ignora a oitava do tom e rejeita tom inválido', () => {
    expect(cifras('A3')[0]).toBe('A7');
    expect(() => blues12('H')).toThrow('Tom inválido');
  });
});

describe('progressaoDoEstilo', () => {
  const cifrasDe = (estilo: 'blues' | 'rock' | 'bossa', tom: string) =>
    progressaoDoEstilo(estilo, tom).map((c) => c.cifra);

  it('rock/pop: I, V, vi, IV duas vezes', () => {
    expect(cifrasDe('rock', 'G')).toEqual(['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C']);
  });

  it('bossa: Imaj7, ii–V, iii7, VI7', () => {
    expect(cifrasDe('bossa', 'C')).toEqual([
      'Cmaj7',
      'Cmaj7',
      'Dm7',
      'G7',
      'Em7',
      'A7',
      'Dm7',
      'G7',
    ]);
  });

  it('blues é o mesmo do blues12, inclusive com quick change', () => {
    expect(progressaoDoEstilo('blues', 'A', { quickChange: true })).toEqual(
      blues12('A', { quickChange: true }),
    );
  });

  it('grafia de cifra popular em tons com bemóis', () => {
    expect(cifrasDe('rock', 'Eb')).toEqual(['Eb', 'Bb', 'Cm', 'Ab', 'Eb', 'Bb', 'Cm', 'Ab']);
    expect(cifrasDe('bossa', 'F')[5]).toBe('D7');
  });

  it('informa grau e tipo de cada compasso', () => {
    const [primeiro, , terceiro] = progressaoDoEstilo('bossa', 'C');
    expect(primeiro).toMatchObject({ grau: 'Imaj7', raiz: 'C', tipo: 'maj7', numero: 1 });
    expect(terceiro).toMatchObject({ grau: 'ii7', raiz: 'D', tipo: 'm7', numero: 3 });
  });

  it('todos os estilos funcionam nos 12 tons e têm andamento padrão', () => {
    for (const estilo of Object.values(ESTILOS)) {
      expect(estilo.bpm).toBeGreaterThan(0);
      for (const tom of TONS) {
        const p = progressaoDoEstilo(estilo.id, tom);
        expect(p).toHaveLength(estilo.forma.length);
        expect(p.every((c) => c.cifra.length > 0)).toBe(true);
      }
    }
  });

  it('rejeita tom inválido', () => {
    expect(() => progressaoDoEstilo('rock', 'H')).toThrow('Tom inválido');
  });
});

describe('degraus de troca de acorde', () => {
  const cifras = (estilo: 'blues' | 'rock' | 'bossa', degrau: 'um-acorde' | 'dois-acordes') =>
    progressaoDoEstilo(estilo, 'A', { degrau }).map((c) => c.cifra);

  it('um acorde só: o primeiro acorde por 4 compassos', () => {
    expect(cifras('blues', 'um-acorde')).toEqual(['A7', 'A7', 'A7', 'A7']);
  });

  it('dois acordes: os dois primeiros acordes diferentes da forma, 4 compassos cada', () => {
    expect(cifras('blues', 'dois-acordes')).toEqual([
      'A7',
      'A7',
      'A7',
      'A7',
      'D7',
      'D7',
      'D7',
      'D7',
    ]);
    expect(cifras('rock', 'dois-acordes')).toEqual(['A', 'A', 'A', 'A', 'E', 'E', 'E', 'E']);
    expect(cifras('bossa', 'dois-acordes').slice(3, 5)).toEqual(['Amaj7', 'Bm7']);
  });

  it('numera os compassos de 1 a N', () => {
    expect(
      progressaoDoEstilo('blues', 'A', { degrau: 'dois-acordes' }).map((c) => c.numero),
    ).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('forma completa é o padrão', () => {
    expect(progressaoDoEstilo('blues', 'A', { degrau: 'completa' })).toEqual(blues12('A'));
  });
});
