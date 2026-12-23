import { describe, expect, it } from 'vitest';
import { apoioDoArpejo } from './apoio';

const historico = (...acertos: boolean[]) =>
  acertos.map((acerto, data) => ({ exercicio: 'braco:arpejo', alvo: 'Ab7', acerto, data }));

describe('apoioDoArpejo', () => {
  it('mostra tudo no acorde novo e esconde conforme os acertos', () => {
    expect(apoioDoArpejo([], 'Ab7')).toBe('todas');
    expect(apoioDoArpejo(historico(true), 'Ab7')).toBe('raiz');
    expect(apoioDoArpejo(historico(true, true, true), 'Ab7')).toBe('nenhuma');
  });

  it('volta um passo a cada erro, sem acumular dívida', () => {
    expect(apoioDoArpejo(historico(false, false, false), 'Ab7')).toBe('todas');
    expect(apoioDoArpejo(historico(false, false, true), 'Ab7')).toBe('raiz');
    expect(apoioDoArpejo(historico(true, true, true, false), 'Ab7')).toBe('raiz');
    expect(apoioDoArpejo([...historico(true, true, false)].reverse(), 'Ab7')).toBe('raiz');
  });

  it('cada acorde tem o seu passo, e outros exercícios não contam', () => {
    expect(apoioDoArpejo(historico(true, true), 'A7')).toBe('todas');
    const ouvido = historico(true).map((t) => ({ ...t, exercicio: 'ouvido:tetrades' }));
    expect(apoioDoArpejo(ouvido, 'Ab7')).toBe('todas');
  });
});
