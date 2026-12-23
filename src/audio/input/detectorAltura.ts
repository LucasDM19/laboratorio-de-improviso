import { PitchDetector } from 'pitchy';
import { contextoDeEntrada } from './contexto';
import type { Quadro } from './estabilizador';
import { type Canal, CORTE_PASSA_ALTAS_HZ, frequenciasDoZumbido, qDoNotch, rms } from './filtros';
import { anotarTempo, microfoneEmUso, pegarMicrofone } from './microfone';

/**
 * Captura o microfone e entrega um Quadro por frame de animação.
 *
 * Spike (issue #3): usa AnalyserNode + pitchy na thread principal. Se a latência medida
 * ficar alta, a próxima etapa é mover a análise para um AudioWorklet (ver plano, seção 4).
 */

/** A base fica abaixo da guitarra na gravação, para dar para ouvir o que você tocou. */
export const VOLUME_DA_BASE_NA_GRAVACAO = 0.5;

export const TAMANHO_JANELA = 2048; // ~43 ms a 48 kHz: cobre ~3,5 períodos do Mi grave (82 Hz)

export interface Detector {
  /** Para de ouvir. A entrada fica aberta um tempo para a próxima tela (ver microfone.ts). */
  parar(): void;
  /** Id e nome do dispositivo que o navegador realmente abriu. */
  readonly entrada: Entrada | null;
  readonly taxaAmostragem: number;
  readonly latenciaBaseMs: number;
  /** Quantos canais a entrada entrega (interfaces costumam ter 2). */
  readonly canais: number;
  /** O som já no canal escolhido e filtrado, em mono, para gravar (diário de gravações). */
  readonly fluxoParaGravar: MediaStream;
  /**
   * Guitarra + outro som (a base) num só fluxo para gravar. O outro som entra atrasado em
   * `atrasoS`, para cair onde a pessoa o ouviu enquanto tocava, e um pouco mais baixo.
   */
  misturarParaGravar(outro: MediaStream, atrasoS: number): MediaStream;
  /** Volume RMS do último quadro, 0–1. */
  volume(): number;
  definirCanal(canal: Canal): void;
  definirFiltroZumbido(ativo: boolean): void;
}

export interface OpcoesDetector {
  idEntrada?: string | undefined;
  canal?: Canal;
  filtrarZumbido?: boolean;
  rede?: 50 | 60;
}

export interface Entrada {
  id: string;
  nome: string;
}

/**
 * Dispositivos de entrada de áudio (microfone do PC, interface de áudio USB...).
 * Os nomes só aparecem depois que o usuário concede permissão ao microfone.
 */
export async function listarEntradas(): Promise<Entrada[]> {
  const dispositivos = await navigator.mediaDevices.enumerateDevices();
  return dispositivos
    .filter((d) => d.kind === 'audioinput' && d.deviceId !== '')
    .map((d, i) => ({ id: d.deviceId, nome: d.label || `Entrada ${i + 1}` }));
}

export async function iniciarDetector(
  aoQuadro: (q: Quadro) => void,
  { idEntrada, canal = 'mistura', filtrarZumbido = true, rede = 60 }: OpcoesDetector = {},
): Promise<Detector> {
  const inicio = performance.now();
  const jaAberto = microfoneEmUso();
  // Antes do microfone: criar o contexto com a interface já em uso é o caso lento no Windows.
  const ctx = contextoDeEntrada();
  const { fluxo: stream, soltar } = await pegarMicrofone(idEntrada);
  const trilha = stream.getAudioTracks()[0];
  const canais = trilha?.getSettings().channelCount ?? 1;
  const fonte = ctx.createMediaStreamSource(stream);

  // Medidores por canal, antes dos filtros, para o diagnóstico.
  const divisor = ctx.createChannelSplitter(2);
  fonte.connect(divisor);
  const medidores = [0, 1].map((i) => {
    const a = ctx.createAnalyser();
    a.fftSize = 1024;
    divisor.connect(a, i);
    return a;
  });
  const bufferMedidor = new Float32Array(1024);

  // Seleção de canal: um ganho por caminho; só o canal escolhido fica com ganho 1.
  const somador = ctx.createGain();
  somador.channelCount = 1;
  somador.channelCountMode = 'explicit';
  somador.channelInterpretation = 'speakers'; // mistura estéreo → mono pela média
  const caminhos: Record<Canal, GainNode> = {
    mistura: ctx.createGain(),
    esquerdo: ctx.createGain(),
    direito: ctx.createGain(),
  };
  fonte.connect(caminhos.mistura);
  divisor.connect(caminhos.esquerdo, 0);
  divisor.connect(caminhos.direito, 1);
  for (const g of Object.values(caminhos)) g.connect(somador);

  // Filtros de zumbido (passa-altas + notches), com desvio quando desligados.
  const passaAltas = ctx.createBiquadFilter();
  passaAltas.type = 'highpass';
  passaAltas.frequency.value = CORTE_PASSA_ALTAS_HZ;
  let ultimo: AudioNode = passaAltas;
  for (const f of frequenciasDoZumbido(rede)) {
    const notch = ctx.createBiquadFilter();
    notch.type = 'notch';
    notch.frequency.value = f;
    notch.Q.value = qDoNotch(f);
    ultimo.connect(notch);
    ultimo = notch;
  }
  const comFiltro = ctx.createGain();
  const semFiltro = ctx.createGain();
  somador.connect(passaAltas);
  ultimo.connect(comFiltro);
  somador.connect(semFiltro);

  const analisador = ctx.createAnalyser();
  analisador.fftSize = TAMANHO_JANELA;
  comFiltro.connect(analisador);
  semFiltro.connect(analisador);
  const paraGravar = ctx.createMediaStreamDestination();
  comFiltro.connect(paraGravar);
  semFiltro.connect(paraGravar);

  const definirCanal = (c: Canal) => {
    for (const [nome, g] of Object.entries(caminhos)) g.gain.value = nome === c ? 1 : 0;
  };
  const definirFiltroZumbido = (ativo: boolean) => {
    comFiltro.gain.value = ativo ? 1 : 0;
    semFiltro.gain.value = ativo ? 0 : 1;
  };
  definirCanal(canal);
  definirFiltroZumbido(filtrarZumbido);

  const detector = PitchDetector.forFloat32Array(TAMANHO_JANELA);
  detector.minVolumeDecibels = -50;
  const buffer = new Float32Array(TAMANHO_JANELA);
  let quadroId = 0;
  let volumeAtual = 0;
  let ouviu = jaAberto;

  const ciclo = () => {
    analisador.getFloatTimeDomainData(buffer);
    const rmsCanais = medidores.map((m) => {
      m.getFloatTimeDomainData(bufferMedidor);
      return rms(bufferMedidor);
    });
    const [frequencia, clareza] = detector.findPitch(buffer, ctx.sampleRate);
    volumeAtual = rms(buffer);
    if (!ouviu && rmsCanais.some((v) => v > 0)) {
      ouviu = true;
      anotarTempo('total até o primeiro som', performance.now() - inicio);
    }
    aoQuadro({ t: performance.now(), frequencia, clareza, rms: volumeAtual, rmsCanais });
    quadroId = requestAnimationFrame(ciclo);
  };
  quadroId = requestAnimationFrame(ciclo);

  const config = trilha?.getSettings();
  return {
    entrada: trilha ? { id: config?.deviceId ?? '', nome: trilha.label } : null,
    taxaAmostragem: ctx.sampleRate,
    canais,
    fluxoParaGravar: paraGravar.stream,
    misturarParaGravar(outro: MediaStream, atrasoS: number) {
      const mistura = ctx.createMediaStreamDestination();
      comFiltro.connect(mistura);
      semFiltro.connect(mistura);
      const atraso = ctx.createDelay(1);
      atraso.delayTime.value = Math.min(0.5, Math.max(0, atrasoS));
      const volume = ctx.createGain();
      volume.gain.value = VOLUME_DA_BASE_NA_GRAVACAO;
      ctx.createMediaStreamSource(outro).connect(atraso).connect(volume).connect(mistura);
      return mistura.stream;
    },
    // Metade da janela de análise + latência de entrada informada pelo navegador.
    latenciaBaseMs: (TAMANHO_JANELA / 2 / ctx.sampleRate) * 1000 + (ctx.baseLatency ?? 0) * 1000,
    volume: () => volumeAtual,
    definirCanal,
    definirFiltroZumbido,
    parar() {
      cancelAnimationFrame(quadroId);
      // O contexto é compartilhado e continua: basta tirar esta análise dele.
      fonte.disconnect();
      comFiltro.disconnect();
      semFiltro.disconnect();
      soltar();
    },
  };
}
