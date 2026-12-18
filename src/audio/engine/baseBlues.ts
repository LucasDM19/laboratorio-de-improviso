import * as Tone from 'tone';
import type { CompassoHarmonico } from '../../core';
import { eventosDoPasso, PASSOS_POR_COMPASSO } from './padroes';

/**
 * Motor da base de blues (issue #4): bateria, baixo e acordes sintetizados com Tone.js,
 * em loop de 12 compassos. Mede eventos que chegaram atrasados ao agendador de áudio.
 */

export interface Estatisticas {
  eventos: number;
  atrasados: number;
  /** Maior atraso observado, em ms. */
  piorAtrasoMs: number;
}

export interface OpcoesBase {
  compassos: CompassoHarmonico[];
  bpm: number;
  shuffle: boolean;
  /** Chamado no instante em que cada compasso começa a soar (sincronizado com a tela). */
  aoCompasso?: (indice: number) => void;
}

const SWING_SHUFFLE = 0.66; // colcheias em quiáltera, o "balanço" do blues

export class BaseBlues {
  private instrumentos: ReturnType<typeof criarInstrumentos> | null = null;
  private idRepeticao: number | null = null;
  private passo = 0;
  private compassos: CompassoHarmonico[] = [];
  private estat: Estatisticas = { eventos: 0, atrasados: 0, piorAtrasoMs: 0 };

  get estatisticas(): Estatisticas {
    return { ...this.estat };
  }

  async tocar({ compassos, bpm, shuffle, aoCompasso }: OpcoesBase): Promise<void> {
    await Tone.start();
    this.parar();
    this.instrumentos ??= criarInstrumentos();
    this.compassos = compassos;
    this.passo = 0;
    this.estat = { eventos: 0, atrasados: 0, piorAtrasoMs: 0 };

    const transporte = Tone.getTransport();
    transporte.bpm.value = bpm;
    this.definirShuffle(shuffle);
    const ctx = Tone.getContext();
    const inst = this.instrumentos;

    this.idRepeticao = transporte.scheduleRepeat((tempo) => {
      const atraso = (ctx.currentTime - tempo) * 1000;
      this.estat.eventos++;
      if (atraso > 0) {
        this.estat.atrasados++;
        this.estat.piorAtrasoMs = Math.max(this.estat.piorAtrasoMs, atraso);
      }

      const indice = Math.floor(this.passo / PASSOS_POR_COMPASSO) % this.compassos.length;
      const compasso = this.compassos[indice];
      if (!compasso) return;
      const e = eventosDoPasso(this.passo, compasso.raiz);
      if (e.bumbo) inst.bumbo.triggerAttackRelease('C1', '8n', tempo);
      if (e.caixa) inst.caixa.triggerAttackRelease('16n', tempo);
      inst.chimbal.triggerAttackRelease('32n', tempo, e.chimbal);
      inst.baixo.triggerAttackRelease(e.baixo, '8n', tempo, 0.9);
      if (e.acorde.length) inst.acordes.triggerAttackRelease(e.acorde, '8n', tempo, 0.5);

      if (this.passo % PASSOS_POR_COMPASSO === 0 && aoCompasso) {
        Tone.getDraw().schedule(() => aoCompasso(indice), tempo);
      }
      this.passo++;
    }, '8n');

    transporte.start('+0.1');
  }

  definirBpm(bpm: number) {
    Tone.getTransport().bpm.rampTo(bpm, 0.2);
  }

  definirShuffle(ativo: boolean) {
    const t = Tone.getTransport();
    t.swingSubdivision = '8n';
    t.swing = ativo ? SWING_SHUFFLE : 0;
  }

  /** Troca a progressão sem parar (vale a partir do próximo passo). */
  definirCompassos(compassos: CompassoHarmonico[]) {
    this.compassos = compassos;
  }

  parar() {
    const t = Tone.getTransport();
    if (this.idRepeticao !== null) t.clear(this.idRepeticao);
    this.idRepeticao = null;
    t.stop();
    t.cancel();
  }
}

function criarInstrumentos() {
  const saida = new Tone.Compressor(-18, 3).toDestination();
  const bumbo = new Tone.MembraneSynth({ pitchDecay: 0.03, octaves: 6 }).connect(saida);
  bumbo.volume.value = -4;
  const caixa = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0 },
  }).connect(saida);
  caixa.volume.value = -14;
  const filtroChimbal = new Tone.Filter(7000, 'highpass').connect(saida);
  const chimbal = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.04, sustain: 0 },
  }).connect(filtroChimbal);
  chimbal.volume.value = -20;
  const baixo = new Tone.MonoSynth({
    oscillator: { type: 'triangle' },
    filter: { Q: 1, type: 'lowpass' },
    filterEnvelope: { attack: 0.005, decay: 0.15, sustain: 0.3, baseFrequency: 200, octaves: 2 },
    envelope: { attack: 0.005, decay: 0.2, sustain: 0.4, release: 0.1 },
  }).connect(saida);
  baixo.volume.value = -6;
  const acordes = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.25, sustain: 0.1, release: 0.2 },
  }).connect(saida);
  acordes.volume.value = -16;
  return { bumbo, caixa, chimbal, baixo, acordes };
}
