import { frequenciaParaNota, type NotaDetectada } from '../../core';

/**
 * Transforma leituras quadro a quadro do detector (frequência, clareza, volume) em eventos
 * musicais: ataque de uma nota e nota estável. Puro e testável; não conhece Web Audio.
 */

export interface Quadro {
  /** Instante em ms (performance.now()). */
  t: number;
  frequencia: number;
  /** 0–1, confiança do detector na altura encontrada. */
  clareza: number;
  /** Volume RMS do quadro, 0–1. */
  rms: number;
  /** Volume RMS de cada canal da entrada, antes dos filtros (diagnóstico). */
  rmsCanais?: readonly number[];
}

export interface ConfigEstabilizador {
  /** Clareza mínima para aceitar a altura. */
  clarezaMinima: number;
  /** RMS mínimo para considerar que há som. */
  rmsMinimo: number;
  /** Quantos quadros seguidos com a mesma nota para considerá-la estável. */
  quadrosEstaveis: number;
  /** Fator de subida do RMS que caracteriza um ataque. */
  fatorAtaque: number;
  /** Faixa útil (guitarra: Mi1 a Mi6 com folga). */
  frequenciaMin: number;
  frequenciaMax: number;
}

export const CONFIG_PADRAO: ConfigEstabilizador = {
  clarezaMinima: 0.9,
  rmsMinimo: 0.01,
  quadrosEstaveis: 3,
  fatorAtaque: 1.8,
  frequenciaMin: 70,
  frequenciaMax: 1400,
};

export type Evento =
  | { tipo: 'ataque'; t: number }
  | { tipo: 'nota'; t: number; nota: NotaDetectada; latenciaMs: number | null };

const HISTORICO_RMS = 6;
/** Depois de um ataque, ignora novos ataques por este tempo (evita disparos em cascata). */
const REFRATARIO_MS = 100;

export class Estabilizador {
  private readonly cfg: ConfigEstabilizador;
  private rmsRecentes: number[] = [];
  private ultimoAtaque: number | null = null;
  private candidato: number | null = null;
  private contagem = 0;
  private notaAtual: number | null = null;

  constructor(cfg: Partial<ConfigEstabilizador> = {}) {
    this.cfg = { ...CONFIG_PADRAO, ...cfg };
  }

  /** Nota estável no momento, ou null em silêncio. */
  get midiAtual(): number | null {
    return this.notaAtual;
  }

  processar(q: Quadro): Evento[] {
    const eventos: Evento[] = [];
    const { cfg } = this;

    const minimoRecente = this.rmsRecentes.length ? Math.min(...this.rmsRecentes) : 0;
    this.rmsRecentes.push(q.rms);
    if (this.rmsRecentes.length > HISTORICO_RMS) this.rmsRecentes.shift();

    if (q.rms < cfg.rmsMinimo) {
      this.candidato = null;
      this.contagem = 0;
      this.notaAtual = null;
      return eventos;
    }

    const foraDoRefratario = this.ultimoAtaque === null || q.t - this.ultimoAtaque >= REFRATARIO_MS;
    if (foraDoRefratario && q.rms >= Math.max(cfg.rmsMinimo, minimoRecente * cfg.fatorAtaque)) {
      this.ultimoAtaque = q.t;
      // Um novo ataque permite reconhecer de novo a mesma nota tocada duas vezes.
      this.notaAtual = null;
      this.candidato = null;
      this.contagem = 0;
      eventos.push({ tipo: 'ataque', t: q.t });
    }

    const valida =
      q.clareza >= cfg.clarezaMinima &&
      q.frequencia >= cfg.frequenciaMin &&
      q.frequencia <= cfg.frequenciaMax;
    if (!valida) return eventos;

    const nota = frequenciaParaNota(q.frequencia);
    if (nota.midi === this.candidato) {
      this.contagem++;
    } else {
      this.candidato = nota.midi;
      this.contagem = 1;
    }

    if (this.contagem === cfg.quadrosEstaveis && nota.midi !== this.notaAtual) {
      this.notaAtual = nota.midi;
      eventos.push({
        tipo: 'nota',
        t: q.t,
        nota,
        latenciaMs: this.ultimoAtaque === null ? null : q.t - this.ultimoAtaque,
      });
    }
    return eventos;
  }
}
