import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Quadro } from '../audio/input/estabilizador';
import { abrirBanco, listarGravacoes, listarTentativas, registrarTentativa } from '../storage';
import { JamPagina } from './JamPagina';

const estado = vi.hoisted(() => ({
  aoCompasso: null as ((i: number) => void) | null,
  aoTempo: null as ((i: number, t: number) => void) | null,
  aoQuadro: null as ((q: Quadro) => void) | null,
  batidas: 17 as number | null,
  falharMicrofone: false,
  parado: 0,
  fluxoBase: { base: true } as unknown,
  misturar: [] as unknown[][],
}));

vi.mock('../audio/engine/base', () => ({
  MotorDeBase: class {
    async tocar(o: { aoCompasso?: (i: number) => void; aoTempo?: (i: number, t: number) => void }) {
      estado.aoCompasso = o.aoCompasso ?? null;
      estado.aoTempo = o.aoTempo ?? null;
    }
    batidasNoInstante() {
      return estado.batidas;
    }
    parar() {
      estado.parado++;
    }
    fluxoDeSaida() {
      return estado.fluxoBase;
    }
    latenciaDeSaidaS() {
      return 0.03;
    }
    definirCompassos() {}
    definirEstilo() {}
    definirBpm() {}
  },
}));

vi.mock('../audio/input/detectorAltura', () => ({
  iniciarDetector: async (cb: (q: Quadro) => void) => {
    if (estado.falharMicrofone) throw new Error('negado');
    estado.aoQuadro = cb;
    return {
      parar() {},
      latenciaBaseMs: 20,
      fluxoParaGravar: { soGuitarra: true },
      misturarParaGravar(outro: unknown, atraso: number) {
        estado.misturar.push([outro, atraso]);
        return { misturado: true };
      },
    };
  },
}));

/** Silêncio seguido de uma nota estável na frequência pedida. */
function tocarNota(frequencia: number, t0: number) {
  const quadros: Quadro[] = [
    { t: t0, frequencia: 0, clareza: 0, rms: 0 },
    ...Array.from({ length: 5 }, (_, i) => ({
      t: t0 + 16 * (i + 1),
      frequencia,
      clareza: 0.98,
      rms: 0.2,
    })),
  ];
  act(() => {
    for (const q of quadros) estado.aoQuadro?.(q);
  });
}

beforeEach(() => {
  estado.aoCompasso = null;
  estado.aoQuadro = null;
  estado.batidas = 17;
  estado.falharMicrofone = false;
});

describe('JamPagina', () => {
  it('antes de começar mostra o acorde de agora, o próximo e os alvos no braço', () => {
    render(<JamPagina />);
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Agora A7 (1 3 5 b7)');
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Depois A7');
    // Posição V (casas 5 a 8): Lá na 6ª corda, casa 5, é a fundamental.
    expect(screen.getByRole('button', { name: /Corda 6, casa 5, Lá \(A\), grau 1/ })).toBeVisible();
  });

  it('acompanha a troca de compasso e marca o próximo acorde em contorno', async () => {
    render(<JamPagina />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
    await screen.findByRole('button', { name: 'Parar' });
    act(() => estado.aoCompasso?.(3));
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Agora A7');
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Depois D7');
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Compasso 4 de 12');
    // Ré (D) não é do A7: aparece como próximo acorde, grau 1.
    expect(
      screen.getByRole('button', { name: /Corda 5, casa 5, Ré \(D\), próximo acorde, grau 1/ }),
    ).toBeInTheDocument();
  });

  it('registra a nota tocada no acorde em que caiu e resume ao parar', async () => {
    render(<JamPagina />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
    await screen.findByRole('button', { name: 'Parar' });
    expect(screen.getByTestId('ultima-nota')).toHaveTextContent('Ouvindo');

    tocarNota(369.99, 1000); // Fá#4 na batida 17: 3ª de D7
    expect(screen.getByTestId('ultima-nota')).toHaveTextContent(
      'Você tocou F#4: nota do acorde (grau 3 de D7).',
    );
    estado.batidas = 1; // compasso 1, A7
    tocarNota(261.63, 2000); // Dó4 sobre A7: b3, de passagem
    expect(screen.getByTestId('ultima-nota')).toHaveTextContent('nota de passagem (grau b3 de A7)');

    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    const resumo = screen.getByTestId('resumo-jam');
    expect(resumo).toHaveTextContent('2 notas tocadas');
    expect(resumo).toHaveTextContent('50% eram notas do acorde da vez');
    expect(resumo).toHaveTextContent('Graus mais tocados: b3 (1), 3 (1)');
  });

  it('sem microfone a base toca e avisa que as notas não serão registradas', async () => {
    estado.falharMicrofone = true;
    render(<JamPagina />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
    await screen.findByRole('button', { name: 'Parar' });
    expect(screen.getByText(/Não deu para abrir o microfone/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(screen.getByTestId('resumo-jam')).toHaveTextContent('Nenhuma nota registrada');
  });

  it('trocar o estilo muda a progressão e o andamento', () => {
    render(<JamPagina />);
    fireEvent.change(screen.getByRole('combobox', { name: /Estilo/ }), {
      target: { value: 'rock' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: /Tom/ }), { target: { value: 'G' } });
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Agora G (1 3 5)');
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Depois D');
    expect(screen.getByText('110 bpm')).toBeInTheDocument();
  });

  it('missão: trava estilo e tom, conta as voltas, para sozinha e pontua', async () => {
    render(<JamPagina />);
    fireEvent.change(screen.getByRole('combobox', { name: /Missão/ }), {
      target: { value: 'pentatonica-menor-blues-a' },
    });
    expect(screen.getByTestId('missao')).toHaveTextContent('Missão: Só a pentatônica menor');
    expect(screen.getByRole('combobox', { name: /Estilo/ })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /Tom/ })).toHaveValue('A');

    fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
    await screen.findByRole('button', { name: 'Parar' });
    act(() => estado.aoCompasso?.(0));
    expect(screen.getByTestId('acordes-jam')).toHaveTextContent('volta 1 de 2');

    estado.batidas = 2;
    tocarNota(220, 1000); // Lá3
    estado.batidas = 6;
    tocarNota(261.63, 2000); // Dó4
    estado.batidas = 96; // fim da 2ª volta
    act(() => {
      for (let i = 1; i < 12; i++) estado.aoCompasso?.(i);
      estado.aoCompasso?.(0); // volta 2
      for (let i = 1; i < 12; i++) estado.aoCompasso?.(i);
      estado.aoCompasso?.(0); // acabou
    });

    const resultado = await screen.findByTestId('resultado-missao');
    expect(resultado).toHaveTextContent('Missão cumprida! · 100%');
    expect(resultado).toHaveTextContent('2 de 2 notas estavam na Lá pentatônica menor');
    expect(screen.getByTestId('xp-missao')).toHaveTextContent('+40 XP');
    expect(screen.getByRole('button', { name: 'Começar jam' })).toBeInTheDocument();

    await waitFor(async () => {
      const ts = await listarTentativas(abrirBanco(), { exercicio: 'jam:escala' });
      expect(ts.at(-1)).toMatchObject({
        alvo: 'pentatonica-menor-blues-a',
        acerto: true,
        resposta: '100%',
      });
    });
  });

  it('na sessão (fixo): sem escolher missão, e "Continuar" devolve o resultado', async () => {
    const aoTerminar = vi.fn();
    render(<JamPagina fixo={{ missao: 'espaco-blues-e' }} aoTerminar={aoTerminar} />);
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Missão/ })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Tom/ })).toHaveValue('E');
    fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
    await screen.findByRole('button', { name: 'Parar' });
    fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    expect(await screen.findByTestId('resultado-missao')).toHaveTextContent(
      'Ainda não foi desta vez · 0%',
    );
    expect(screen.getByTestId('xp-missao')).toHaveTextContent('+15 XP');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(aoTerminar).toHaveBeenCalledWith({ passou: false, pontuacao: 0 });
  });

  it('grava a jam e guarda no diário ao parar', async () => {
    class GravadorFalso extends EventTarget {
      static isTypeSupported = (t: string) => t === 'audio/webm;codecs=opus';
      state = 'inactive';
      mimeType = 'audio/webm;codecs=opus';
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        const dados = {
          size: 3,
          type: this.mimeType,
          arrayBuffer: async () => new ArrayBuffer(3),
        };
        this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: dados }));
        this.dispatchEvent(new Event('stop'));
      }
    }
    const blobOriginal = globalThis.Blob;
    // O Blob final junta as partes; aqui basta um objeto com arrayBuffer().
    globalThis.Blob = class {
      type: string;
      constructor(_partes: unknown[], o: { type: string }) {
        this.type = o.type;
      }
      async arrayBuffer() {
        return new ArrayBuffer(3);
      }
    } as unknown as typeof Blob;
    vi.stubGlobal('MediaRecorder', GravadorFalso);
    try {
      render(<JamPagina />);
      expect(screen.getByRole('checkbox', { name: 'Gravar no diário' })).toBeChecked();
      fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
      await screen.findByRole('button', { name: 'Parar' });
      expect(screen.getByTestId('gravacao')).toHaveTextContent('Gravando');
      // A base entra na gravação, atrasada pela saída (30 ms) + entrada da guitarra (20 ms).
      const [[fluxo, atraso]] = estado.misturar as [[unknown, number]];
      expect(fluxo).toBe(estado.fluxoBase);
      expect(atraso).toBeCloseTo(0.05);
      tocarNota(220, 1000);
      fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
      expect(await screen.findByText(/Gravação salva no/)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'diário' })).toHaveAttribute('href', '#/diario');
      const [g] = await listarGravacoes(abrirBanco());
      expect(g).toMatchObject({
        titulo: 'Jam livre · Blues em A',
        estilo: 'blues',
        tom: 'A',
        notas: 1,
        tipo: 'audio/webm;codecs=opus',
      });
    } finally {
      vi.unstubAllGlobals();
      globalThis.Blob = blobOriginal;
    }
  });

  describe('troca de acordes (issue #47)', () => {
    it('no compasso antes da troca conta os tempos até o próximo acorde', async () => {
      render(<JamPagina />);
      fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
      await screen.findByRole('button', { name: 'Parar' });
      act(() => estado.aoTempo?.(3, 1)); // compasso 4, 2º tempo: faltam 3 para o D7
      expect(screen.getByTestId('contagem-troca')).toHaveTextContent('D7 em 3');
      act(() => estado.aoTempo?.(3, 2));
      expect(screen.getByTestId('contagem-troca')).toHaveTextContent('D7 em 2');
      act(() => estado.aoTempo?.(3, 3));
      expect(screen.getByTestId('contagem-troca')).toHaveTextContent('D7 em 1');
      act(() => estado.aoTempo?.(4, 0)); // D7 seguido de D7: sem contagem
      expect(screen.queryByTestId('contagem-troca')).not.toBeInTheDocument();
      act(() => estado.aoTempo?.(3, 3));
      fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
      expect(screen.queryByTestId('contagem-troca')).not.toBeInTheDocument();
    });

    it('marca a nota comum e só mostra o próximo acorde antes da troca', async () => {
      render(<JamPagina />);
      fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
      await screen.findByRole('button', { name: 'Parar' });
      act(() => estado.aoCompasso?.(1));
      expect(screen.queryByRole('button', { name: /próximo acorde/ })).not.toBeInTheDocument();
      act(() => estado.aoCompasso?.(3));
      // Lá está no A7 e no D7.
      expect(
        screen.getByRole('button', {
          name: /Corda 6, casa 5, Lá \(A\), grau 1, tônica, serve também no próximo acorde/,
        }),
      ).toHaveClass('comum');
      expect(
        screen.getByRole('button', { name: /Corda 5, casa 7, Mi \(E\), grau 5$/ }),
      ).not.toHaveClass('comum');
      fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    });

    it('mapa fixo mostra a escala ao fundo; "só o acorde" esconde', () => {
      render(<JamPagina />);
      // Ré (D) é da pentatônica de Lá menor, mas não do A7.
      const re = /Corda 5, casa 5, Ré \(D\), na escala/;
      expect(screen.getByRole('button', { name: re })).toHaveClass('fundo');
      fireEvent.change(screen.getByRole('combobox', { name: /Mapa/ }), {
        target: { value: 'acorde' },
      });
      expect(screen.queryByRole('button', { name: re })).not.toBeInTheDocument();
    });

    it('progressão em degraus: um acorde só, dois acordes', async () => {
      render(<JamPagina />);
      const progressao = screen.getByRole('combobox', { name: /Progressão/ });
      fireEvent.change(progressao, { target: { value: 'um-acorde' } });
      expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Depois A7');
      fireEvent.change(progressao, { target: { value: 'dois-acordes' } });
      fireEvent.click(screen.getByRole('button', { name: 'Começar jam' }));
      await screen.findByRole('button', { name: 'Parar' });
      act(() => estado.aoCompasso?.(3));
      expect(screen.getByTestId('acordes-jam')).toHaveTextContent('Compasso 4 de 8');
      expect(screen.getByTestId('acordes-jam')).toHaveTextContent('D7');
      fireEvent.click(screen.getByRole('button', { name: 'Parar' }));
    });

    it('missão com andamento que sobe: começa lenta e sobe depois de cumprida', async () => {
      await registrarTentativa(abrirBanco(), {
        exercicio: 'jam:nota-comum',
        alvo: 'nota-comum-a7-d7',
        resposta: '100%',
        acerto: true,
        latenciaMs: null,
        data: Date.now(),
        detalhes: { bpm: 60 },
      });
      render(<JamPagina />);
      fireEvent.change(screen.getByRole('combobox', { name: /Missão/ }), {
        target: { value: 'nota-comum-a7-d7' },
      });
      expect(screen.getByRole('combobox', { name: /Progressão/ })).toHaveValue('dois-acordes');
      expect(screen.getByRole('combobox', { name: /Progressão/ })).toBeDisabled();
      expect(await screen.findByText('64 bpm')).toBeInTheDocument();
      expect(screen.getByTestId('andamento-missao')).toHaveTextContent(
        'Andamento de hoje: 64 bpm. Sobe 4 bpm a cada vez que você cumprir, até 90.',
      );
    });

    it('na sessão, a missão com andamento abre no andamento inicial', () => {
      render(<JamPagina fixo={{ missao: 'um-acorde-a7' }} />);
      expect(screen.getByText('60 bpm')).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /Progressão/ })).toHaveValue('um-acorde');
    });
  });
});
