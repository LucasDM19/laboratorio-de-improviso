import { describe, expect, it } from 'vitest';
import { criarAleatorio, inteiroEntre } from './aleatorio';
import { type Alvo, calcularPlacar, gerarAlvos, type Tentativa } from './testeAltura';

const alvo = (midi: number): Alvo => ({ corda: 1, casa: midi - 64, midi, nome: 'x' });
const tentativa = (midi: number, detectado: number | null, latenciaMs: number | null = 50) => ({
  alvo: alvo(midi),
  midiDetectado: detectado,
  latenciaMs,
});

describe('criarAleatorio', () => {
  it('é reproduzível pelo seed e fica entre 0 e 1', () => {
    const a = criarAleatorio(42);
    const b = criarAleatorio(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('inteiroEntre respeita os limites', () => {
    const r = criarAleatorio(1);
    const vistos = new Set<number>();
    for (let i = 0; i < 500; i++) vistos.add(inteiroEntre(r, 0, 3));
    expect([...vistos].sort()).toEqual([0, 1, 2, 3]);
  });
});

describe('gerarAlvos', () => {
  it('gera posições válidas entre as casas 0 e 12, de forma reproduzível', () => {
    const alvos = gerarAlvos(7, 50);
    expect(alvos).toHaveLength(50);
    expect(gerarAlvos(7, 50)).toEqual(alvos);
    for (const a of alvos) {
      expect(a.corda).toBeGreaterThanOrEqual(1);
      expect(a.corda).toBeLessThanOrEqual(6);
      expect(a.casa).toBeGreaterThanOrEqual(0);
      expect(a.casa).toBeLessThanOrEqual(12);
      expect(a.midi).toBeGreaterThanOrEqual(40);
      expect(a.midi).toBeLessThanOrEqual(76);
    }
  });
});

describe('calcularPlacar', () => {
  it('placar vazio', () => {
    const p = calcularPlacar([]);
    expect(p.taxaAcerto).toBe(0);
    expect(p.latenciaMedianaMs).toBeNull();
    expect(p.aprovado).toBe(false);
  });

  it('separa acertos, erros de oitava, outros erros e falta de detecção', () => {
    const p = calcularPlacar([
      tentativa(64, 64, 40),
      tentativa(64, 76),
      tentativa(64, 65),
      tentativa(64, null, null),
    ]);
    expect(p).toMatchObject({ total: 4, acertos: 1, errosDeOitava: 1, semDeteccao: 1 });
    expect(p.taxaAcerto).toBe(0.25);
  });

  it('calcula mediana e p90 da latência só nos acertos', () => {
    const ts: Tentativa[] = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((ms) =>
      tentativa(60, 60, ms),
    );
    ts.push(tentativa(60, 61, 999));
    const p = calcularPlacar(ts);
    expect(p.latenciaMedianaMs).toBe(50);
    expect(p.latenciaP90Ms).toBe(90);
  });

  it('soma as notas do caminho e calcula o desvio mediano de afinação nos acertos', () => {
    const p = calcularPlacar([
      { ...tentativa(60, 60), notasNoCaminho: [59, 58], cents: -40 },
      { ...tentativa(62, 62), notasNoCaminho: [], cents: -30 },
      { ...tentativa(64, 64), cents: -45 },
      { ...tentativa(65, 64), notasNoCaminho: [63], cents: 10 },
      tentativa(67, 67),
    ]);
    expect(p.notasNoCaminho).toBe(3);
    expect(p.desvioCentsMediano).toBe(-40);
  });

  it('ignora acertos sem latência medida', () => {
    expect(calcularPlacar([tentativa(60, 60, null)]).latenciaMedianaMs).toBeNull();
  });

  it('aprova com ≥ 20 tentativas, ≥ 95% e mediana < 100 ms', () => {
    const boas = Array.from({ length: 19 }, () => tentativa(60, 60, 80));
    expect(calcularPlacar(boas).aprovado).toBe(false); // poucas tentativas
    const vinte = [...boas, tentativa(60, 60, 80)];
    expect(calcularPlacar(vinte).aprovado).toBe(true);
    expect(calcularPlacar([...boas, tentativa(60, 61)]).aprovado).toBe(true); // exatamente 95%
    expect(calcularPlacar([...boas.slice(1), tentativa(60, 61), tentativa(60, 61)]).aprovado).toBe(
      false,
    );
    const lentas = Array.from({ length: 20 }, () => tentativa(60, 60, 150));
    expect(calcularPlacar(lentas).aprovado).toBe(false);
  });
});
