import { describe, expect, it } from 'vitest';
import { LICOES } from '../content/licoes';
import {
  licaoSeguinte,
  licoesConcluidas,
  niveisDaTrilha,
  praticaPassou,
  proximaLicao,
} from './trilha';

const feita = (alvo: string, acerto = true) => ({ exercicio: 'licao', alvo, acerto, data: 1 });
const [primeira, segunda] = LICOES as [(typeof LICOES)[number], (typeof LICOES)[number]];

describe('trilha', () => {
  it('lições concluídas vêm das tentativas "licao" com acerto', () => {
    const ts = [
      feita(primeira.id),
      feita(segunda.id, false),
      { exercicio: 'braco:nota', alvo: segunda.id, acerto: true, data: 1 },
    ];
    expect(licoesConcluidas(ts)).toEqual(new Set([primeira.id]));
  });

  it('próxima lição: a primeira não concluída, ou null no fim', () => {
    expect(proximaLicao([])?.id).toBe(primeira.id);
    expect(proximaLicao([feita(primeira.id)])?.id).toBe(segunda.id);
    expect(proximaLicao(LICOES.map((l) => feita(l.id)))).toBeNull();
  });

  it('o diagnóstico pula os níveis abaixo dele', () => {
    const diag = (nivel: number, data: number) => ({
      exercicio: 'diagnostico',
      alvo: String(nivel),
      acerto: true,
      data,
    });
    expect(proximaLicao([diag(2, 1)])?.nivel).toBe(2);
    // Vale o mais recente.
    expect(proximaLicao([diag(3, 1), diag(1, 2)])?.id).toBe(primeira.id);
  });

  it('níveis com tema e contagem de feitas', () => {
    const niveis = niveisDaTrilha([feita(primeira.id)]);
    expect(niveis.map((n) => n.nivel)).toEqual([1, 2, 3]);
    expect(niveis[0]).toMatchObject({ tema: 'Pentatônica e blues de 12 compassos', feitas: 1 });
    expect(niveis.reduce((s, n) => s + n.licoes.length, 0)).toBe(LICOES.length);
    const semTema = niveisDaTrilha([], [{ ...primeira, nivel: 9 }]);
    expect(semTema[0]?.tema).toBe('Nível 9');
  });

  it('prática passa pela meta (treinos) ou pela missão cumprida (jam)', () => {
    const braco = {
      tipo: 'braco',
      exercicio: 'nota',
      regiao: 'v',
      quantidade: 10,
      meta: 0.8,
    } as const;
    expect(praticaPassou(braco, { acertos: 8, total: 10 })).toBe(true);
    expect(praticaPassou(braco, { acertos: 7, total: 10 })).toBe(false);
    expect(praticaPassou(braco, { acertos: 0, total: 0 })).toBe(false);
    expect(praticaPassou(braco, { passou: true })).toBe(false);
    const jam = { tipo: 'jam', missao: 'espaco-blues-e' } as const;
    expect(praticaPassou(jam, { passou: true })).toBe(true);
    expect(praticaPassou(jam, { passou: false })).toBe(false);
    expect(praticaPassou(jam, { acertos: 1, total: 1 })).toBe(false);
  });

  it('lição seguinte', () => {
    expect(licaoSeguinte(primeira.id)?.id).toBe(segunda.id);
    expect(licaoSeguinte(LICOES.at(-1)?.id ?? '')).toBeNull();
    expect(licaoSeguinte('nao-existe')).toBeNull();
  });
});
