/**
 * Grava um MediaStream com o MediaRecorder do navegador (issue #39). Escolhe o primeiro formato
 * suportado: Opus em WebM (Chrome, Firefox, Android) ou AAC em MP4 (Safari, iPhone).
 */

const FORMATOS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];

export interface Gravado {
  dados: Blob;
  tipo: string;
  duracaoMs: number;
}

export interface Gravador {
  parar(): Promise<Gravado>;
  cancelar(): void;
}

export function podeGravar(): boolean {
  return typeof MediaRecorder !== 'undefined';
}

export function formatoSuportado(): string | null {
  if (!podeGravar()) return null;
  return FORMATOS.find((f) => MediaRecorder.isTypeSupported(f)) ?? '';
}

export function iniciarGravacao(fluxo: MediaStream): Gravador | null {
  const formato = formatoSuportado();
  if (formato === null) return null;
  const gravador = new MediaRecorder(fluxo, {
    ...(formato ? { mimeType: formato } : {}),
    audioBitsPerSecond: 96_000,
  });
  const partes: Blob[] = [];
  const inicio = performance.now();
  gravador.addEventListener('dataavailable', (e) => {
    if (e.data.size > 0) partes.push(e.data);
  });
  gravador.start(1000);
  return {
    parar: () =>
      new Promise<Gravado>((resolve) => {
        gravador.addEventListener(
          'stop',
          () => {
            const tipo = gravador.mimeType || formato || 'audio/webm';
            resolve({
              dados: new Blob(partes, { type: tipo }),
              tipo,
              duracaoMs: performance.now() - inicio,
            });
          },
          { once: true },
        );
        if (gravador.state !== 'inactive') gravador.stop();
      }),
    cancelar() {
      if (gravador.state !== 'inactive') gravador.stop();
    },
  };
}
