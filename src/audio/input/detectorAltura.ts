import { PitchDetector } from 'pitchy';
import type { Quadro } from './estabilizador';

/**
 * Captura o microfone e entrega um Quadro por frame de animação.
 *
 * Spike (issue #3): usa AnalyserNode + pitchy na thread principal. Se a latência medida
 * ficar alta, a próxima etapa é mover a análise para um AudioWorklet (ver plano, seção 4).
 */

export const TAMANHO_JANELA = 2048; // ~43 ms a 48 kHz: cobre ~3,5 períodos do Mi grave (82 Hz)

export interface Detector {
  parar(): void;
  /** Id e nome do dispositivo que o navegador realmente abriu. */
  readonly entrada: Entrada | null;
  readonly taxaAmostragem: number;
  readonly latenciaBaseMs: number;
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
  idEntrada?: string,
): Promise<Detector> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(idEntrada ? { deviceId: { exact: idEntrada } } : {}),
      // Processamentos de voz atrapalham a leitura de instrumento.
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  const trilha = stream.getAudioTracks()[0];
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const fonte = ctx.createMediaStreamSource(stream);
  const analisador = ctx.createAnalyser();
  analisador.fftSize = TAMANHO_JANELA;
  fonte.connect(analisador);

  const detector = PitchDetector.forFloat32Array(TAMANHO_JANELA);
  detector.minVolumeDecibels = -50;
  const buffer = new Float32Array(TAMANHO_JANELA);
  let quadroId = 0;

  const ciclo = () => {
    analisador.getFloatTimeDomainData(buffer);
    let soma = 0;
    for (const v of buffer) soma += v * v;
    const rms = Math.sqrt(soma / buffer.length);
    const [frequencia, clareza] = detector.findPitch(buffer, ctx.sampleRate);
    aoQuadro({ t: performance.now(), frequencia, clareza, rms });
    quadroId = requestAnimationFrame(ciclo);
  };
  quadroId = requestAnimationFrame(ciclo);

  const config = trilha?.getSettings();
  return {
    entrada: trilha ? { id: config?.deviceId ?? '', nome: trilha.label } : null,
    taxaAmostragem: ctx.sampleRate,
    // Metade da janela de análise + latência de entrada informada pelo navegador.
    latenciaBaseMs: (TAMANHO_JANELA / 2 / ctx.sampleRate) * 1000 + (ctx.baseLatency ?? 0) * 1000,
    parar() {
      cancelAnimationFrame(quadroId);
      for (const trilha of stream.getTracks()) trilha.stop();
      void ctx.close();
    },
  };
}
