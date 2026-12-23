import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Detector } from '../audio/input/detectorAltura';
import { abrirEntradaPreferida } from '../audio/input/entradaPreferida';
import type { Quadro } from '../audio/input/estabilizador';
import { posicoesDaClasse } from '../core';
import { cifrasDosTipos, gerarPerguntas, type Pergunta, posicoesDoMidi } from '../exercises/braco';
import { abrirBanco, listarTentativas, registrarTentativa } from '../storage';
import { TreinoBraco } from './TreinoBraco';

vi.mock('../audio/engine/notaAvulsa', () => ({ tocarNota: () => Promise.resolve() }));
vi.mock('../audio/input/entradaPreferida', async (original) => ({
  ...(await original<typeof import('../audio/input/entradaPreferida')>()),
  abrirEntradaPreferida: vi.fn(() => Promise.reject(new Error('sem microfone'))),
}));
vi.mock('../ui/OuvindoEntrada', () => ({ OuvindoEntrada: () => null }));

const SEED = 1234;
const V = { casaMin: 5, casaMax: 8 };

function casa(corda: number, numero: number) {
  return screen.getByRole('button', { name: new RegExp(`^Corda ${corda}, casa ${numero},`) });
}

function respostaCerta(p: Pergunta) {
  if (p.tipo === 'nota') return posicoesDaClasse(p.classe, p.regiao)[0];
  if (p.tipo === 'intervalo') return posicoesDoMidi(p.midiAlvo, p.regiao)[0];
  throw new Error('não usado');
}

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(SEED);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('TreinoBraco', () => {
  it('faz uma rodada de notas clicando, explica o erro e guarda as tentativas', async () => {
    const perguntas = gerarPerguntas('nota', 10, SEED, V);
    render(<TreinoBraco />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    expect(await screen.findByTestId('enunciado')).toHaveTextContent(perguntas[0]?.enunciado ?? '');

    // Primeira: erra de propósito (uma casa acima da resposta certa).
    const certa = respostaCerta(perguntas[0] as Pergunta);
    const errada =
      certa && certa.casa < 8 ? { ...certa, casa: certa.casa + 1 } : { corda: 1, casa: 5 };
    fireEvent.click(casa(errada.corda, errada.casa));
    expect(screen.getByTestId('feedback')).toHaveTextContent(/Você tocou .* mais perto está/);
    expect(screen.getByTestId('feedback')).toHaveClass('errado');
    // A resposta aparece marcada no braço.
    expect(document.querySelectorAll('.braco-casa.marcada').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));

    for (const p of perguntas.slice(1)) {
      expect(screen.getByTestId('enunciado')).toHaveTextContent(p.enunciado);
      const r = respostaCerta(p);
      fireEvent.click(casa(r?.corda ?? 0, r?.casa ?? 0));
      expect(screen.getByTestId('feedback')).toHaveClass('certo');
      const proxima = screen.queryByRole('button', { name: 'Próxima' });
      if (proxima) fireEvent.click(proxima);
    }
    expect(screen.getByTestId('placar')).toHaveTextContent('9 de 10 certas');
    expect(screen.getByRole('button', { name: 'Treinar de novo' })).toBeInTheDocument();

    const db = abrirBanco();
    await waitFor(async () =>
      expect(await listarTentativas(db, { exercicio: 'braco:nota' })).toHaveLength(10),
    );
    const [primeira] = await listarTentativas(db, { exercicio: 'braco:nota' });
    expect(primeira).toMatchObject({
      acerto: false,
      latenciaMs: null,
      detalhes: { via: 'clique' },
    });
    db.close();
  });

  it('arpejo: avança nota a nota e mostra os graus já tocados', async () => {
    // Com o histórico vazio, a revisão dá peso igual a tudo.
    const [p] = gerarPerguntas('arpejo', 1, SEED, V, () => 1) as Extract<
      Pergunta,
      { tipo: 'arpejo' }
    >[];
    render(<TreinoBraco />);
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'arpejo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    const passos = await screen.findByRole('list', { name: 'Notas do arpejo' });
    expect(passos.querySelector('[aria-current="step"]')).toHaveTextContent('1');
    for (const nota of p?.notas ?? []) {
      const pos = posicoesDaClasse(nota, V)[0];
      await act(async () => {
        fireEvent.click(casa(pos?.corda ?? 0, pos?.casa ?? 0));
      });
    }
    expect(screen.getByTestId('feedback')).toHaveTextContent(`Arpejo de ${p?.cifra} completo!`);
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeInTheDocument();
  });

  it('arpejo: esconde as notas conforme os acertos e mostra a quem pede ajuda', async () => {
    const [p] = gerarPerguntas('arpejo', 1, SEED, V, () => 1, ['menor']) as Extract<
      Pergunta,
      { tipo: 'arpejo' }
    >[];
    const cifra = p?.cifra ?? '';
    const notas = p?.notas ?? [];
    const db = abrirBanco();
    await db.tentativas.clear();
    const aoTerminar = vi.fn();
    const comecar = async () => {
      const tela = render(
        <TreinoBraco
          fixo={{ tipo: 'arpejo', regiao: 'v', quantidade: 1, acordes: ['menor'] }}
          aoTerminar={aoTerminar}
        />,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Começar esta etapa' }));
      expect(await screen.findByTestId('enunciado')).toHaveTextContent(cifra);
      return tela;
    };
    const marcadas = () => document.querySelectorAll('.braco-casa.marcada').length;
    const casasDe = (ns: string[]) => ns.flatMap((n) => posicoesDaClasse(n, V)).length;
    const tocar = (n: string) => {
      const pos = posicoesDaClasse(n, V)[0];
      fireEvent.click(casa(pos?.corda ?? 0, pos?.casa ?? 0));
    };
    const guardadas = (n: number) =>
      waitFor(async () => {
        const ts = await listarTentativas(db, { exercicio: 'braco:arpejo' });
        expect(ts).toHaveLength(n);
        return ts.at(-1);
      });

    // Acorde novo: tudo à vista desde o início, e vale como acerto.
    let tela = await comecar();
    expect(marcadas()).toBe(casasDe(notas));
    expect(screen.queryByRole('button', { name: 'Ver as notas no braço' })).toBeNull();
    notas.forEach(tocar);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(aoTerminar).toHaveBeenLastCalledWith({ acertos: 1, total: 1 });
    await guardadas(1);
    tela.unmount();

    // Um acerto em cada um dos outros acordes, para a revisão sortear o mesmo de novo.
    for (const alvo of cifrasDosTipos(['menor'])) {
      if (alvo === cifra) continue;
      await registrarTentativa(db, {
        exercicio: 'braco:arpejo',
        alvo,
        resposta: null,
        acerto: true,
        latenciaMs: null,
        data: SEED,
      });
    }

    // Depois de um acerto: só a fundamental, e as outras aparecem quando ela as toca.
    tela = await comecar();
    expect(marcadas()).toBe(casasDe(notas.slice(0, 1)));
    notas.slice(0, 2).forEach(tocar);
    expect(marcadas()).toBe(casasDe(notas.slice(0, 2)));

    // Pedir para ver mostra tudo, mas não conta como acerto.
    fireEvent.click(screen.getByRole('button', { name: 'Ver as notas no braço' }));
    expect(marcadas()).toBe(casasDe(notas));
    notas.slice(2).forEach(tocar);
    expect(screen.getByTestId('feedback')).toHaveTextContent(/completo!.*volta na revisão/);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(aoTerminar).toHaveBeenLastCalledWith({ acertos: 0, total: 1 });
    await guardadas(13);
    const ultima = (await listarTentativas(db)).find((t) => t.detalhes?.ajuda);
    expect(ultima).toMatchObject({ alvo: cifra, acerto: false });
    tela.unmount();
    db.close();
  });

  it('arpejo pelo microfone não tem limite de tempo; achar a nota continua com 20 s', async () => {
    let aoQuadro: (q: Quadro) => void = () => {};
    vi.mocked(abrirEntradaPreferida).mockImplementation(async (f) => {
      aoQuadro = f;
      return { parar: () => {} } as Detector;
    });
    const silencio = (t: number) =>
      act(async () => aoQuadro({ t, frequencia: 0, clareza: 0, rms: 0 }));
    for (const tipo of ['arpejo', 'nota'] as const) {
      const tela = render(<TreinoBraco fixo={{ tipo, regiao: 'v', quantidade: 2 }} />);
      fireEvent.click(screen.getByRole('button', { name: 'Começar esta etapa' }));
      await screen.findByTestId('enunciado');
      fireEvent.click(screen.getByRole('button', { name: /ligar microfone/ }));
      await screen.findByRole('button', { name: 'Desligar microfone' });
      await silencio(performance.now() + 600_000);
      const feedback = screen.getByTestId('feedback');
      if (tipo === 'nota') expect(feedback).toHaveTextContent('O tempo acabou');
      else expect(feedback).toBeEmptyDOMElement();
      tela.unmount();
    }
    vi.mocked(abrirEntradaPreferida).mockRejectedValue(new Error('sem microfone'));
  });

  it('intervalo: destaca a casa de partida', async () => {
    const [p] = gerarPerguntas('intervalo', 1, SEED, V) as Extract<
      Pergunta,
      { tipo: 'intervalo' }
    >[];
    render(<TreinoBraco />);
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'intervalo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    await screen.findByTestId('enunciado');
    expect(casa(p?.origem.corda ?? 0, p?.origem.casa ?? 0)).toHaveClass('alvo');
    const r = respostaCerta(p as Pergunta);
    fireEvent.click(casa(r?.corda ?? 0, r?.casa ?? 0));
    expect(screen.getByTestId('feedback')).toHaveTextContent(/^Isso!/);
  });

  it('sem microfone, avisa e deixa responder clicando', async () => {
    render(<TreinoBraco />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /ligar microfone/ }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/clicando no braço/);
  });
});
