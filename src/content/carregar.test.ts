import { describe, expect, it } from 'vitest';
import { FONTES, secao } from './carregar';

describe('carregar', () => {
  it('expõe o mapeamento validado e acha seções pela chave', () => {
    expect(FONTES.obra.licenca).toBe('CC BY-SA 4.0');
    expect(secao('modos').titulo).toMatch(/Modes/);
  });

  it('falha alto para uma chave inexistente', () => {
    expect(() => secao('nao-existe')).toThrow(/inexistente/);
  });
});
