import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import texto from '../../content/fontes.yaml?raw';
import { SchemaFontes } from './fontes';

const bruto = parse(texto);

describe('content/fontes.yaml', () => {
  const resultado = SchemaFontes.safeParse(bruto);

  it('segue o schema', () => {
    expect(resultado.error?.issues ?? []).toEqual([]);
  });

  it('cobre os 8 níveis da trilha, com os níveis 1–3 marcados como MVP', () => {
    const dados = SchemaFontes.parse(bruto);
    expect(dados.niveis.map((n) => n.nivel)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(dados.niveis.filter((n) => n.mvp).map((n) => n.nivel)).toEqual([1, 2, 3]);
  });

  it('todas as seções são usadas por algum nível e só linkam o livro (sem cópia)', () => {
    const dados = SchemaFontes.parse(bruto);
    const usadas = new Set(dados.niveis.flatMap((n) => n.secoes));
    expect(Object.keys(dados.secoes).filter((s) => !usadas.has(s))).toEqual([]);
    expect(Object.values(dados.secoes).every((s) => s.reuso === 'link')).toBe(true);
  });
});

describe('SchemaFontes', () => {
  it('rejeita nível citando seção inexistente e URL fora do livro', () => {
    const ruim = structuredClone(bruto);
    ruim.niveis[0].secoes.push('nao-existe');
    ruim.secoes.triades.url = 'https://exemplo.com/triades';
    const r = SchemaFontes.safeParse(ruim);
    const msgs = (r.error?.issues ?? []).map((i) => i.message).join(' | ');
    expect(msgs).toContain('seção inexistente: nao-existe');
    expect(msgs).toContain('precisa apontar para o OMT2');
  });
});
