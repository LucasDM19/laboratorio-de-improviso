/**
 * O microfone aberto, compartilhado por todas as telas.
 *
 * Em alguns PCs, abrir uma interface de áudio leva muitos segundos, e isso se repetia a cada
 * etapa da sessão. Aqui a entrada continua aberta por um tempo depois que a tela a solta, e a
 * próxima tela a reaproveita na hora. "Desligar microfone" fecha de verdade.
 */
export const MANTER_ABERTO_MS = 5 * 60_000;

interface Aberto {
  id: string | undefined;
  fluxo: Promise<MediaStream>;
  usos: number;
  fechar: ReturnType<typeof setTimeout> | undefined;
}

let aberto: Aberto | null = null;
let pronto: MediaStream | null = null;

/** Quanto o navegador levou em cada parte da última abertura, para achar lentidão. */
export interface TempoDeAbertura {
  parte: string;
  ms: number;
}
let tempos: TempoDeAbertura[] = [];
export const temposDaAbertura = (): readonly TempoDeAbertura[] => tempos;
export function zerarTempos() {
  tempos = [];
}
export function anotarTempo(parte: string, ms: number) {
  tempos = [...tempos.filter((t) => t.parte !== parte), { parte, ms: Math.round(ms) }];
}
export async function medir<T>(parte: string, fazer: () => Promise<T>): Promise<T> {
  const inicio = performance.now();
  try {
    return await fazer();
  } finally {
    anotarTempo(parte, performance.now() - inicio);
  }
}

const vivo = (s: MediaStream) => s.getAudioTracks().some((t) => t.readyState === 'live');

/**
 * Há uma entrada aberta, ou ainda abrindo? A tela nova entra nela sem outro clique, mesmo que a
 * pessoa tenha mudado de etapa antes de um microfone lento responder.
 */
export const microfoneEmUso = () => aberto !== null && (pronto === null || vivo(pronto));

/** Fecha a entrada de verdade (o ícone de microfone do navegador apaga). */
export function fecharMicrofone() {
  const a = aberto;
  aberto = null;
  pronto = null;
  if (!a) return;
  clearTimeout(a.fechar);
  a.fluxo.then(
    (s) => {
      for (const t of s.getTracks()) t.stop();
    },
    () => {},
  );
}

function serve(a: Aberto, id: string | undefined) {
  if (pronto && !vivo(pronto)) return false; // interface desconectada
  return a.id === id || (!!id && pronto?.getAudioTracks()[0]?.getSettings().deviceId === id);
}

/** Abre a entrada, ou reaproveita a que já está aberta ou abrindo. Devolva com `soltar`. */
export async function pegarMicrofone(
  id: string | undefined,
): Promise<{ fluxo: MediaStream; soltar: () => void }> {
  if (aberto && !serve(aberto, id)) fecharMicrofone();
  if (!aberto) {
    const novo: Aberto = {
      id,
      usos: 0,
      fechar: undefined,
      fluxo: medir(id ? 'abrir a entrada escolhida' : 'abrir a entrada padrão', () =>
        navigator.mediaDevices.getUserMedia({
          audio: {
            ...(id ? { deviceId: { exact: id } } : {}),
            // Pede os dois canais: em interfaces, a guitarra pode estar só na entrada 1 ou só na 2.
            channelCount: { ideal: 2 },
            // Processamentos de voz atrapalham a leitura de instrumento.
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        }),
      ),
    };
    aberto = novo;
    novo.fluxo.then(
      (s) => {
        if (aberto === novo) pronto = s;
      },
      () => {
        if (aberto === novo) aberto = null;
      },
    );
  }
  const meu = aberto;
  clearTimeout(meu.fechar);
  meu.usos++;
  let soltou = false;
  const soltar = () => {
    if (soltou) return;
    soltou = true;
    meu.usos--;
    if (meu.usos > 0 || aberto !== meu) return;
    meu.fechar = setTimeout(() => {
      if (aberto === meu) fecharMicrofone();
    }, MANTER_ABERTO_MS);
  };
  return { fluxo: await meu.fluxo, soltar };
}
