import * as Tone from 'tone';

/** Toca notas avulsas com um som de corda dedilhada (Karplus-Strong), ao clicar no braço. */
let sintetizador: Tone.PluckSynth | null = null;

export async function tocarNota(midi: number): Promise<void> {
  await Tone.start();
  sintetizador ??= new Tone.PluckSynth({
    attackNoise: 1,
    dampening: 3500,
    resonance: 0.96,
  }).toDestination();
  sintetizador.triggerAttack(Tone.Frequency(midi, 'midi').toFrequency(), Tone.now());
}
