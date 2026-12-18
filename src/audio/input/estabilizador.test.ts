import { describe, expect, it } from 'vitest';
import { midiParaFrequencia } from '../../core';
import { Estabilizador, type Evento, type Quadro } from './estabilizador';

const A2 = midiParaFrequencia(45);
const E4 = midiParaFrequencia(64);

function alimentar(est: Estabilizador, quadros: Quadro[]): Evento[] {
  return quadros.flatMap((q) => est.processar(q));
}

function seq(inicio: number, n: number, freq: number, rms = 0.1, clareza = 0.97): Quadro[] {
  return Array.from({ length: n }, (_, i) => ({
    t: inicio + i * 16,
    frequencia: freq,
    clareza,
    rms,
  }));
}

describe('Estabilizador', () => {
  it('emite ataque e depois nota estável com a latência desde o ataque', () => {
    const est = new Estabilizador();
    const eventos = alimentar(est, [...seq(0, 3, 0, 0.001, 0), ...seq(48, 5, A2)]);
    expect(eventos[0]).toEqual({ tipo: 'ataque', t: 48 });
    const nota = eventos.find((e) => e.tipo === 'nota');
    expect(nota).toMatchObject({ tipo: 'nota', t: 80, latenciaMs: 32 });
    expect(nota?.tipo === 'nota' && nota.nota.nome).toBe('A2');
    expect(est.midiAtual).toBe(45);
  });

  it('não repete a mesma nota enquanto ela soa', () => {
    const est = new Estabilizador();
    const eventos = alimentar(est, seq(0, 20, E4));
    expect(eventos.filter((e) => e.tipo === 'nota')).toHaveLength(1);
  });

  it('ignora leituras com clareza baixa ou fora da faixa da guitarra', () => {
    const est = new Estabilizador();
    expect(alimentar(est, seq(0, 10, E4, 0.1, 0.5)).filter((e) => e.tipo === 'nota')).toHaveLength(
      0,
    );
    expect(alimentar(est, seq(200, 10, 3000)).filter((e) => e.tipo === 'nota')).toHaveLength(0);
  });

  it('volta ao silêncio quando o volume cai', () => {
    const est = new Estabilizador();
    alimentar(est, seq(0, 5, E4));
    est.processar({ t: 100, frequencia: 0, clareza: 0, rms: 0.0001 });
    expect(est.midiAtual).toBeNull();
  });

  it('reconhece a mesma nota tocada de novo após um novo ataque', () => {
    const est = new Estabilizador();
    const eventos = alimentar(est, [
      ...seq(0, 5, E4, 0.1),
      ...seq(80, 4, E4, 0.03), // decaimento
      ...seq(144, 5, E4, 0.2), // nova palhetada
    ]);
    expect(eventos.filter((e) => e.tipo === 'nota')).toHaveLength(2);
  });

  it('troca de nota sem novo ataque (ligado) também é reconhecida', () => {
    const est = new Estabilizador();
    const eventos = alimentar(est, [...seq(0, 5, A2), ...seq(80, 5, E4)]);
    const notas = eventos.flatMap((e) => (e.tipo === 'nota' ? [e.nota.nome] : []));
    expect(notas).toEqual(['A2', 'E4']);
  });

  it('não dispara ataques em cascata durante a subida do volume', () => {
    const est = new Estabilizador();
    const rampa = [0.001, 0.02, 0.05, 0.1, 0.15, 0.2].map((rms, i) => ({
      t: i * 16,
      frequencia: E4,
      clareza: 0.97,
      rms,
    }));
    expect(alimentar(est, rampa).filter((e) => e.tipo === 'ataque')).toHaveLength(1);
  });
});
