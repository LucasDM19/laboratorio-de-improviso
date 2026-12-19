import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirBanco, listarTentativas } from '../storage';
import { DiagnosticoPagina } from './DiagnosticoPagina';

type Fim = (r: { acertos: number; total: number }) => void;
const notas = vi.hoisted(() => ({ braco: 8, ouvido: 7, jam: true }));

vi.mock('./TreinoBraco', () => ({
  TreinoBraco: ({ aoTerminar }: { aoTerminar: Fim }) => (
    <button type="button" onClick={() => aoTerminar({ acertos: notas.braco, total: 8 })}>
      fim braço
    </button>
  ),
}));
vi.mock('./OuvidoPagina', () => ({
  OuvidoPagina: ({ aoTerminar }: { aoTerminar: Fim }) => (
    <button type="button" onClick={() => aoTerminar({ acertos: notas.ouvido, total: 8 })}>
      fim ouvido
    </button>
  ),
}));
vi.mock('./JamPagina', () => ({
  JamPagina: ({
    aoTerminar,
  }: {
    aoTerminar: (r: { passou: boolean; pontuacao: number }) => void;
  }) => (
    <button type="button" onClick={() => aoTerminar({ passou: notas.jam, pontuacao: 1 })}>
      fim jam
    </button>
  ),
}));

function fazer() {
  render(<DiagnosticoPagina />);
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Etapa 1 de 3: Braço');
  fireEvent.click(screen.getByRole('button', { name: 'fim braço' }));
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Etapa 2 de 3: Ouvido');
  fireEvent.click(screen.getByRole('button', { name: 'fim ouvido' }));
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Etapa 3 de 3: Jam');
  fireEvent.click(screen.getByRole('button', { name: 'fim jam' }));
}

describe('DiagnosticoPagina', () => {
  it('três etapas e o nível em que começar, guardado no aparelho', async () => {
    fazer();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Comece no nível 3: Escala maior e campo harmônico',
    );
    expect(screen.getByRole('link', { name: 'Ir para a trilha' })).toHaveAttribute(
      'href',
      '#/trilha',
    );
    await waitFor(async () => {
      const ts = await listarTentativas(abrirBanco(), { exercicio: 'diagnostico' });
      expect(ts.at(-1)).toMatchObject({
        alvo: '3',
        resposta: 'braço 100%, ouvido 88%, jam cumprida',
      });
    });
  });

  it('sem cumprir a jam, começa no nível 1', () => {
    notas.jam = false;
    fazer();
    expect(screen.getByTestId('resultado-diagnostico')).toHaveTextContent(
      'a troca de A7 para D7 ainda não saiu',
    );
  });
});
