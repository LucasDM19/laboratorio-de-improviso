import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gerarPerguntasOuvido, nomeDaResposta } from '../exercises/ouvido';
import { abrirBanco, listarTentativas } from '../storage';
import { OuvidoPagina } from './OuvidoPagina';

const tocarNotas = vi.fn((_m: readonly number[], _modo: string) => Promise.resolve());
vi.mock('../audio/engine/piano', () => ({
  tocarNotas: (m: readonly number[], modo: string) => tocarNotas(m, modo),
}));

const SEED = 777;
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(SEED);
  tocarNotas.mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe('OuvidoPagina', () => {
  it('faz uma rodada de intervalos: toca, explica o erro, marca a certa e guarda', async () => {
    const perguntas = gerarPerguntasOuvido('intervalo-melodico', 10, SEED, 1);
    render(<OuvidoPagina />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    expect(tocarNotas).toHaveBeenCalledWith(expect.any(Array), 'separado');
    expect(screen.getByRole('heading', { name: 'Que intervalo é este?' })).toBeInTheDocument();

    // Primeira: erra de propósito.
    const p0 = perguntas[0];
    if (!p0) throw new Error();
    const errada = p0.opcoes.find((o) => o !== p0.resposta) as string;
    fireEvent.click(screen.getByRole('button', { name: nomeDaResposta(p0, errada) }));
    expect(screen.getByTestId('feedback')).toHaveTextContent(/^Você respondeu .* mas era/);
    expect(screen.getByRole('button', { name: nomeDaResposta(p0, p0.resposta) })).toHaveClass(
      'certa',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));

    for (const p of perguntas.slice(1)) {
      fireEvent.click(screen.getByRole('button', { name: nomeDaResposta(p, p.resposta) }));
      expect(screen.getByTestId('feedback')).toHaveTextContent(/^Isso/);
      const prox = screen.queryByRole('button', { name: 'Próxima' });
      if (prox) fireEvent.click(prox);
    }
    expect(screen.getByTestId('placar')).toHaveTextContent('9 de 10 certas');

    const db = abrirBanco();
    await waitFor(async () =>
      expect(await listarTentativas(db, { exercicio: 'ouvido:intervalo-melodico' })).toHaveLength(
        10,
      ),
    );
    db.close();
  });

  it('acordes: toca junto, arpeja sob pedido e não mostra o microfone', () => {
    render(<OuvidoPagina />);
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'tetrades' } });
    expect(screen.queryByLabelText('Nível')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    expect(tocarNotas).toHaveBeenLastCalledWith(expect.any(Array), 'junto');
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir arpejado' }));
    expect(tocarNotas).toHaveBeenLastCalledWith(expect.any(Array), 'arpejo');
    expect(screen.getAllByRole('button', { name: /^acorde/ })).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /ligar microfone/ })).not.toBeInTheDocument();
  });

  it('sem microfone, avisa e deixa responder clicando', async () => {
    render(<OuvidoPagina />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /ligar microfone/ }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/Responda clicando/);
  });
});
