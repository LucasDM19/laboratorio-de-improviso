import { anotarTempo } from './microfone';

/**
 * O AudioContext da análise do microfone, um só para o app todo.
 *
 * No Windows, criar um AudioContext abre também a saída de som e pode travar a página por
 * segundos, ainda mais com a mesma interface sendo aberta como entrada. Por isso ele é criado uma
 * vez, antes do microfone, e sem saída: aqui o som só é analisado e gravado, nunca tocado.
 */
let contexto: AudioContext | null = null;

/** `sinkId` ainda não está nos tipos do DOM; navegadores sem suporte ignoram a opção. */
type OpcoesSemSaida = AudioContextOptions & { sinkId: { type: 'none' } };

function acordar() {
  if (contexto?.state === 'suspended') contexto.resume().catch(() => {});
}

export function contextoDeEntrada(): AudioContext {
  if (!contexto || contexto.state === 'closed') {
    const inicio = performance.now();
    const opcoes: OpcoesSemSaida = { latencyHint: 'interactive', sinkId: { type: 'none' } };
    contexto = new AudioContext(opcoes);
    anotarTempo('preparar o áudio', performance.now() - inicio);
    // Aberto ao carregar a página, ele pode só ter permissão de rodar depois do primeiro gesto.
    for (const gesto of ['pointerdown', 'keydown'] as const) {
      window.addEventListener(gesto, acordar, { capture: true });
    }
  }
  acordar();
  return contexto;
}
