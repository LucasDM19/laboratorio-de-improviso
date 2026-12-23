import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fecharMicrofone,
  MANTER_ABERTO_MS,
  microfoneEmUso,
  pegarMicrofone,
  temposDaAbertura,
  zerarTempos,
} from './microfone';

const fluxoFalso = (deviceId: string) => {
  const trilha = {
    readyState: 'live',
    getSettings: () => ({ deviceId }),
    stop() {
      trilha.readyState = 'ended';
    },
  };
  return { trilha, getTracks: () => [trilha], getAudioTracks: () => [trilha] };
};
type Fluxo = ReturnType<typeof fluxoFalso>;
let abertos: Fluxo[] = [];
const getUserMedia = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  abertos = [];
  zerarTempos();
  getUserMedia.mockReset();
  getUserMedia.mockImplementation(async (c: { audio: { deviceId?: { exact: string } } }) => {
    const f = fluxoFalso(c.audio.deviceId?.exact ?? 'padrao');
    abertos.push(f);
    return f;
  });
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
});
afterEach(() => {
  fecharMicrofone();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('microfone compartilhado', () => {
  it('a segunda tela reaproveita a entrada, sem abrir de novo', async () => {
    const a = await pegarMicrofone('umc');
    a.soltar();
    expect(microfoneEmUso()).toBe(true);
    const b = await pegarMicrofone('umc');
    expect(b.fluxo).toBe(a.fluxo);
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(temposDaAbertura().map((t) => t.parte)).toEqual(['abrir a entrada escolhida']);
    // Em uso, não fecha pelo tempo; soltar duas vezes conta uma.
    a.soltar();
    vi.advanceTimersByTime(MANTER_ABERTO_MS * 2);
    expect(microfoneEmUso()).toBe(true);
  });

  it('fecha sozinho depois de um tempo sem uso', async () => {
    (await pegarMicrofone(undefined)).soltar();
    vi.advanceTimersByTime(MANTER_ABERTO_MS);
    await vi.runAllTimersAsync();
    expect(microfoneEmUso()).toBe(false);
    expect(abertos[0]?.trilha.readyState).toBe('ended');
  });

  it('trocar de entrada fecha a anterior; a padrão serve se for a mesma', async () => {
    await pegarMicrofone(undefined);
    await pegarMicrofone('padrao');
    expect(getUserMedia).toHaveBeenCalledOnce();
    await pegarMicrofone('umc');
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(abertos[0]?.trilha.readyState).toBe('ended');
  });

  it('dois pedidos durante a espera viram um só', async () => {
    const primeira = pegarMicrofone('umc');
    expect(microfoneEmUso()).toBe(true); // ainda abrindo
    const [a, b] = await Promise.all([primeira, pegarMicrofone('umc')]);
    expect(a.fluxo).toBe(b.fluxo);
    expect(getUserMedia).toHaveBeenCalledOnce();
  });

  it('reabre se a interface foi desconectada ou se a abertura falhou', async () => {
    getUserMedia.mockRejectedValueOnce(new Error('ocupada'));
    await expect(pegarMicrofone('umc')).rejects.toThrow('ocupada');
    await pegarMicrofone('umc');
    abertos[0]?.trilha.stop();
    expect(microfoneEmUso()).toBe(false);
    await pegarMicrofone('umc');
    expect(getUserMedia).toHaveBeenCalledTimes(3);
  });
});
