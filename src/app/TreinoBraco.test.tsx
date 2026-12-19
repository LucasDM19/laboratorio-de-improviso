import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { posicoesDaClasse } from '../core';
import { gerarPerguntas, type Pergunta, posicoesDoMidi } from '../exercises/braco';
import { abrirBanco, listarTentativas } from '../storage';
import { TreinoBraco } from './TreinoBraco';

vi.mock('../audio/engine/notaAvulsa', () => ({ tocarNota: () => Promise.resolve() }));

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
