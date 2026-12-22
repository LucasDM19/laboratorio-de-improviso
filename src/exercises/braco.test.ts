import { describe, expect, it } from 'vitest';
import { midiNaPosicao } from '../core';
import {
  avaliarArpejo,
  avaliarIntervalo,
  avaliarNota,
  cifrasDosTipos,
  descreverAlvo,
  gerarPerguntas,
  nomeDoIntervalo,
  type Pergunta,
  posicoesDoMidi,
} from './braco';

const REGIAO = { casaMin: 5, casaMax: 8 };
type P<T extends Pergunta['tipo']> = Extract<Pergunta, { tipo: T }>;

describe('gerarPerguntas', () => {
  it('é determinístico pelo seed', () => {
    expect(gerarPerguntas('nota', 10, 42, REGIAO)).toEqual(gerarPerguntas('nota', 10, 42, REGIAO));
    expect(gerarPerguntas('nota', 10, 42, REGIAO)).not.toEqual(
      gerarPerguntas('nota', 10, 43, REGIAO),
    );
  });

  it('gera intervalos com origem na região e alvo tocável na região', () => {
    for (const p of gerarPerguntas('intervalo', 50, 7, REGIAO) as P<'intervalo'>[]) {
      expect(p.origem.casa).toBeGreaterThanOrEqual(5);
      expect(p.origem.casa).toBeLessThanOrEqual(8);
      expect(midiNaPosicao(p.origem)).toBe(p.midiOrigem);
      expect(p.midiAlvo).toBeGreaterThan(p.midiOrigem);
      expect(posicoesDoMidi(p.midiAlvo, REGIAO).length).toBeGreaterThan(0);
      expect(p.enunciado).toMatch(/toque a .* acima/);
    }
  });

  it('limita os arpejos aos tipos de acorde pedidos', () => {
    const cifras = cifrasDosTipos(['maior', 'menor']);
    expect(cifras.size).toBe(24);
    expect(cifras).not.toContain('Ab7');
    const ps = gerarPerguntas('arpejo', 60, 3, REGIAO, undefined, ['maior', 'menor']);
    for (const p of ps as P<'arpejo'>[]) {
      expect(cifras).toContain(p.cifra);
      expect(p.graus).toHaveLength(3);
    }
    expect(() => gerarPerguntas('arpejo', 1, 3, REGIAO, undefined, [])).toThrow();
  });

  it('gera arpejos com notas e graus na ordem', () => {
    const [p] = gerarPerguntas('arpejo', 1, 3, REGIAO) as P<'arpejo'>[];
    expect(p?.notas.length).toBe(p?.graus.length);
    expect(p?.graus[0]).toBe('1');
    expect(p?.enunciado).toContain(p?.cifra);
  });

  it('recusa região inválida', () => {
    expect(() => gerarPerguntas('nota', 1, 1, { casaMin: 8, casaMax: 5 })).toThrow(/Região/);
    expect(() => gerarPerguntas('nota', 1, 1, { casaMin: -1, casaMax: 5 })).toThrow(/Região/);
  });
});

describe('avaliarNota', () => {
  const p: P<'nota'> = { tipo: 'nota', classe: 'G', regiao: REGIAO, enunciado: '' };
  it('aceita a nota em qualquer oitava', () => {
    expect(avaliarNota(p, 43).acerto).toBe(true); // Sol1, 6ª corda casa 3
    expect(avaliarNota(p, 67).acerto).toBe(true); // Sol4
  });
  it('explica para que lado ir', () => {
    expect(avaliarNota(p, 45)).toEqual({
      acerto: false,
      explicacao:
        'Você tocou Lá. O Sol mais perto está 2 casas abaixo (para o lado da cabeça) na mesma corda.',
    });
    expect(avaliarNota(p, 42).explicacao).toContain('1 casa acima (para o lado do corpo)');
  });
});

describe('avaliarIntervalo', () => {
  // Lá na 6ª corda, casa 5 (A2 = 45); 3ª maior acima = Dó♯ (49).
  const p: P<'intervalo'> = {
    tipo: 'intervalo',
    origem: { corda: 6, casa: 5 },
    midiOrigem: 45,
    intervalo: '3M',
    midiAlvo: 49,
    regiao: REGIAO,
    enunciado: '',
  };
  it('aceita só a nota exata', () => {
    expect(avaliarIntervalo(p, 49)).toEqual({
      acerto: true,
      explicacao: 'Isso! Dó♯ é a 3ª maior acima.',
    });
  });
  it('explica o intervalo tocado (o exemplo da issue)', () => {
    expect(avaliarIntervalo(p, 50).explicacao).toBe(
      'Você tocou a 4ª justa (Ré). A 3ª maior está 1 casa abaixo (para o lado da cabeça) na mesma corda.',
    );
    expect(avaliarIntervalo(p, 48).explicacao).toContain('a 3ª menor (Dó)');
  });
  it('avisa oitava errada e direção errada', () => {
    expect(avaliarIntervalo(p, 61).explicacao).toMatch(/oitava errada.*12 casas abaixo/);
    expect(avaliarIntervalo(p, 37).explicacao).toMatch(/oitava errada.*12 casas acima/);
    expect(avaliarIntervalo(p, 43).explicacao).toMatch(/não está acima.*4 casas acima/);
    expect(avaliarIntervalo(p, 45).acerto).toBe(false);
  });
});

describe('avaliarArpejo', () => {
  const p: P<'arpejo'> = {
    tipo: 'arpejo',
    raiz: 'A',
    tipoAcorde: 'm7',
    cifra: 'Am7',
    notas: ['A', 'C', 'E', 'G'],
    graus: ['1', 'b3', '5', 'b7'],
    regiao: REGIAO,
    enunciado: '',
  };
  it('avança nota a nota e conclui na última', () => {
    expect(avaliarArpejo(p, 0, 45)).toMatchObject({ acerto: true, concluido: false });
    expect(avaliarArpejo(p, 1, 60).explicacao).toBe('Isso, b3 (Dó). Agora a 5.');
    expect(avaliarArpejo(p, 3, 55)).toMatchObject({ acerto: true, concluido: true });
  });
  it('explica a nota errada em relação à raiz', () => {
    expect(avaliarArpejo(p, 1, 49).explicacao).toBe(
      'Esperava a b3 (Dó), você tocou Dó♯, a 3ª maior da raiz, que nem está no acorde. A b3 está 1 casa abaixo (para o lado da cabeça) na mesma corda.',
    );
    expect(avaliarArpejo(p, 1, 52).explicacao).not.toContain('nem está no acorde');
  });
  it('recusa índice fora do arpejo', () => {
    expect(() => avaliarArpejo(p, 4, 45)).toThrow(/Índice/);
  });
});

describe('auxiliares', () => {
  it('nomeia intervalos e recusa os compostos', () => {
    expect(nomeDoIntervalo('5P')).toBe('5ª justa');
    expect(nomeDoIntervalo('8P')).toBe('oitava');
    expect(() => nomeDoIntervalo('9M')).toThrow();
  });
  it('acha as posições de uma nota exata', () => {
    expect(posicoesDoMidi(45, { casaMin: 0, casaMax: 5 })).toEqual([
      { corda: 5, casa: 0 },
      { corda: 6, casa: 5 },
    ]);
  });
  it('descreve o alvo para o histórico', () => {
    const [n, i, a] = [
      gerarPerguntas('nota', 1, 1, REGIAO)[0],
      gerarPerguntas('intervalo', 1, 1, REGIAO)[0],
      gerarPerguntas('arpejo', 1, 1, REGIAO)[0],
    ] as Pergunta[];
    expect(descreverAlvo(n as Pergunta)).toMatch(/^[A-G][#b]?$/);
    expect(descreverAlvo(i as Pergunta)).toMatch(/^[A-G][#b]?\d\+\d[mMP]$/);
    expect(descreverAlvo(a as Pergunta)).toMatch(/^[A-G]/);
  });
});
