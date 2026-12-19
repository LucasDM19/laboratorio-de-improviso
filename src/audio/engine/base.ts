import * as Tone from 'tone';
import type { CompassoHarmonico, IdEstilo } from '../../core';
import { eventosDoPasso, PASSOS_POR_COMPASSO } from './padroes';

/**
 * Motor das bases (issues #4 e #36): bateria, percussão e piano com amostras gravadas (CC0),
 * tocados com Tone.js em loop sobre a progressão do estilo. Mede eventos que chegaram atrasados
 * ao agendador de áudio.
 */

export interface Estatisticas {
  eventos: number;
  atrasados: number;
  /** Maior atraso observado, em ms. */
  piorAtrasoMs: number;
}

export interface OpcoesBase {
  estilo?: IdEstilo;
  compassos: CompassoHarmonico[];
  bpm: number;
  shuffle: boolean;
  /** Chamado no instante em que cada compasso começa a soar (sincronizado com a tela). */
  aoCompasso?: (indice: number) => void;
  /** Chamado a cada tempo (semínima) que soa, com o compasso e o tempo dentro dele (0 a 3). */
  aoTempo?: (indice: number, tempo: number) => void;
}

const SWING_SHUFFLE = 0.66; // colcheias em quiáltera, o "balanço" do blues

export class MotorDeBase {
  private instrumentos: Awaited<ReturnType<typeof criarInstrumentos>> | null = null;
  private idRepeticao: number | null = null;
  private passo = 0;
  private compassos: CompassoHarmonico[] = [];
  private estilo: IdEstilo = 'blues';
  private destinoGravacao: MediaStreamAudioDestinationNode | null = null;
  private estat: Estatisticas = { eventos: 0, atrasados: 0, piorAtrasoMs: 0 };

  get estatisticas(): Estatisticas {
    return { ...this.estat };
  }

  async tocar({
    estilo = 'blues',
    compassos,
    bpm,
    shuffle,
    aoCompasso,
    aoTempo,
  }: OpcoesBase): Promise<void> {
    await Tone.start();
    this.parar();
    this.instrumentos ??= await criarInstrumentos();
    this.compassos = compassos;
    this.estilo = estilo;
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
      const e = eventosDoPasso(this.passo, compasso, this.estilo);
      if (e.bumbo) inst.bumbo(tempo, this.estilo === 'bossa');
      if (e.caixa) inst.caixa(tempo, this.passo % 16 >= 8);
      if (e.fantasma) inst.fantasma(tempo);
      if (e.aro) inst.aro(tempo);
      if (e.chimbal > 0) inst.chimbal(tempo, e.chimbal);
      if (e.chocalho > 0) inst.chocalho(tempo, e.chocalho, this.passo % 2 === 0);
      if (e.baixo) inst.baixo(e.baixo, tempo, this.estilo === 'bossa' ? '4n' : '8n');
      if (e.acorde.length) inst.acorde(e.acorde, tempo);

      // A tela acompanha o que se OUVE: o desenho vai para o instante do evento mais a latência
      // de saída (no celular, com fone Bluetooth, passa de 0,2 s).
      const naTela = tempo + this.latenciaDeSaidaS();
      const passoNoCompasso = this.passo % PASSOS_POR_COMPASSO;
      if (passoNoCompasso === 0 && aoCompasso) {
        Tone.getDraw().schedule(() => aoCompasso(indice), naTela);
      }
      if (passoNoCompasso % 2 === 0 && aoTempo) {
        const t = passoNoCompasso / 2;
        Tone.getDraw().schedule(() => aoTempo(indice, t), naTela);
      }
      this.passo++;
    }, '8n');

    transporte.start('+0.1');
  }

  /**
   * Batidas (semínimas) desde o início da base no instante `tPerformance` (performance.now()),
   * levando em conta a latência de saída do áudio: é o que a pessoa ouvia naquele momento.
   * Null se a base não está tocando.
   */
  batidasNoInstante(tPerformance: number): number | null {
    if (this.idRepeticao === null) return null;
    const transporte = Tone.getTransport();
    const bruto = Tone.getContext().rawContext as AudioContext;
    const carimbo = bruto.getOutputTimestamp?.();
    const tempoDoContexto =
      carimbo?.contextTime !== undefined && carimbo.performanceTime !== undefined
        ? carimbo.contextTime + (tPerformance - carimbo.performanceTime) / 1000
        : bruto.currentTime -
          (bruto.outputLatency ?? 0) +
          (tPerformance - performance.now()) / 1000;
    return Math.max(0, transporte.getTicksAtTime(tempoDoContexto) / transporte.PPQ);
  }

  /**
   * O som da base como MediaStream, para gravar junto com a guitarra (issue #45). Só existe
   * depois de `tocar()` ter carregado os instrumentos.
   */
  fluxoDeSaida(): MediaStream | null {
    if (!this.instrumentos) return null;
    if (!this.destinoGravacao) {
      this.destinoGravacao = Tone.getContext().createMediaStreamDestination();
      Tone.connect(this.instrumentos.saida, this.destinoGravacao);
    }
    return this.destinoGravacao.stream;
  }

  /** Quanto tempo o som da base leva até sair no fone ou na caixa, em segundos. */
  latenciaDeSaidaS(): number {
    const bruto = Tone.getContext().rawContext as AudioContext;
    return bruto.outputLatency || bruto.baseLatency || 0;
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

  /** Troca o estilo sem parar (vale a partir do próximo passo). */
  definirEstilo(estilo: IdEstilo) {
    this.estilo = estilo;
  }

  parar() {
    const t = Tone.getTransport();
    if (this.idRepeticao !== null) t.clear(this.idRepeticao);
    this.idRepeticao = null;
    t.stop();
    t.cancel();
  }
}

/** Amostras gravadas (Versilian Community Sample Library, CC0), em public/amostras. */
const PASTA = `${import.meta.env.BASE_URL}amostras/`;
const NOTAS_PIANO = ['C1', 'G1', 'C2', 'G2', 'C3', 'G3', 'C4', 'G4', 'C5'];

/** Pequena variação humana: ninguém toca duas vezes igual nem exatamente na grade. */
function humano(maxMs: number) {
  return (Math.random() * maxMs) / 1000;
}
function variar(db: number) {
  return (Math.random() * 2 - 1) * db;
}

async function criarInstrumentos() {
  const saida = new Tone.Compressor(-20, 2.5).toDestination();
  const sala = new Tone.Reverb({ decay: 1.4, preDelay: 0.01, wet: 0.18 }).connect(saida);
  await sala.ready;

  const bateria = new Tone.Players(
    {
      bumbo: `${PASTA}bumbo.mp3`,
      caixa: `${PASTA}caixa-v7.mp3`,
      caixa2: `${PASTA}caixa-v5.mp3`,
      fantasma: `${PASTA}caixa-fantasma.mp3`,
      chimbal: `${PASTA}chimbal-v3.mp3`,
      chimbalForte: `${PASTA}chimbal-v4.mp3`,
      aro: `${PASTA}aro.mp3`,
      chocalho1: `${PASTA}chocalho-1.mp3`,
      chocalho2: `${PASTA}chocalho-2.mp3`,
    },
    { fadeOut: 0.05 },
  ).connect(sala);
  // O bumbo de orquestra fica mais "bateria" sem os graves longos e o ataque mais seco.
  const filtroBumbo = new Tone.Filter(180, 'lowpass').connect(saida);
  bateria.player('bumbo').disconnect().connect(filtroBumbo);

  const piano = new Tone.Sampler({
    urls: Object.fromEntries(NOTAS_PIANO.map((n) => [n, `piano-${n}.mp3`])),
    baseUrl: PASTA,
    release: 0.4,
  }).connect(sala);

  await Tone.loaded();

  return {
    saida,
    bumbo(tempo: number, suave = false) {
      const p = bateria.player('bumbo');
      p.volume.value = (suave ? -9 : -2) + variar(1);
      p.start(tempo + humano(4));
    },
    caixa(tempo: number, alterna: boolean) {
      const p = bateria.player(alterna ? 'caixa2' : 'caixa');
      p.volume.value = (alterna ? -3 : -6) + variar(1.5);
      p.start(tempo + humano(6));
    },
    fantasma(tempo: number) {
      const p = bateria.player('fantasma');
      p.volume.value = -20 + variar(3);
      p.start(tempo + humano(8));
    },
    chimbal(tempo: number, intensidade: number) {
      const p = bateria.player(intensidade > 0.6 ? 'chimbalForte' : 'chimbal');
      p.volume.value = -14 + 10 * Math.log10(intensidade) + variar(2);
      p.start(tempo + humano(5));
    },
    aro(tempo: number) {
      const p = bateria.player('aro');
      p.volume.value = -8 + variar(1.5);
      p.start(tempo + humano(5));
    },
    chocalho(tempo: number, intensidade: number, idaOuVolta: boolean) {
      // Alterna os dois sentidos do chocalho, como a mão indo e voltando.
      const p = bateria.player(idaOuVolta ? 'chocalho1' : 'chocalho2');
      p.volume.value = -16 + 10 * Math.log10(intensidade) + variar(2);
      p.start(tempo + humano(4));
    },
    baixo(nota: string, tempo: number, duracao: string) {
      piano.triggerAttackRelease(nota, duracao, tempo + humano(5), 0.75 + variar(0.08));
    },
    acorde(notas: string[], tempo: number) {
      // Notas do acorde levemente espalhadas, como uma mão de verdade.
      notas.forEach((n, i) => {
        piano.triggerAttackRelease(n, '8n', tempo + i * 0.006 + humano(6), 0.45 + variar(0.06));
      });
    },
  };
}
