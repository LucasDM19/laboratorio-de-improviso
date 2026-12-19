import * as Tone from 'tone';

/**
 * Piano gravado (amostras CC0 da VCSL em public/amostras) para o treino de ouvido.
 * Carrega na primeira vez que toca (~270 KB).
 */
const NOTAS = ['C1', 'G1', 'C2', 'G2', 'C3', 'G3', 'C4', 'G4', 'C5'];
let piano: Promise<Tone.Sampler> | null = null;

function carregar() {
  piano ??= (async () => {
    const s = new Tone.Sampler({
      urls: Object.fromEntries(NOTAS.map((n) => [n, `piano-${n}.mp3`])),
      baseUrl: `${import.meta.env.BASE_URL}amostras/`,
      release: 0.8,
    }).toDestination();
    await Tone.loaded();
    return s;
  })();
  return piano;
}

const freq = (midi: number) => Tone.Frequency(midi, 'midi').toFrequency();

/**
 * Toca notas MIDI: juntas (`'junto'`), uma depois da outra (`'separado'`, 0,8 s entre elas)
 * ou arpejadas rápido (`'arpejo'`).
 */
export async function tocarNotas(
  midis: readonly number[],
  modo: 'junto' | 'separado' | 'arpejo',
): Promise<void> {
  await Tone.start();
  const s = await carregar();
  const agora = Tone.now() + 0.05;
  const passo = modo === 'junto' ? 0 : modo === 'separado' ? 0.8 : 0.18;
  const duracao = modo === 'separado' ? 0.9 : 1.6;
  midis.forEach((m, i) => {
    s.triggerAttackRelease(freq(m), duracao, agora + i * passo, 0.8);
  });
}

/** Libera o áudio ainda dentro do clique (exigência do Safari), antes de qualquer espera. */
export function prepararAudio(): void {
  Tone.start().catch(() => {});
}
