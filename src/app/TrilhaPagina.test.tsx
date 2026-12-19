import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LICOES } from '../content/licoes';
import { abrirBanco, listarTentativas, registrarTentativa } from '../storage';
import { TrilhaPagina } from './TrilhaPagina';

type Fim = (r: { acertos: number; total: number }) => void;

// As práticas de verdade têm testes próprios; aqui elas só devolvem um resultado.
vi.mock('./TreinoBraco', () => ({
  TreinoBraco: ({ fixo, aoTerminar }: { fixo: { tipo: string }; aoTerminar: Fim }) => (
    <div>
      <span>braço: {fixo.tipo}</span>
      <button type="button" onClick={() => aoTerminar({ acertos: 9, total: 10 })}>
        acertar braço
      </button>
      <button type="button" onClick={() => aoTerminar({ acertos: 2, total: 10 })}>
        errar braço
      </button>
    </div>
  ),
}));
vi.mock('./OuvidoPagina', () => ({
  OuvidoPagina: ({ fixo }: { fixo: { tipo: string } }) => <span>ouvido: {fixo.tipo}</span>,
}));
vi.mock('./JamPagina', () => ({
  JamPagina: ({
    fixo,
    aoTerminar,
  }: {
    fixo: { missao: string };
    aoTerminar: (r: { passou: boolean; pontuacao: number }) => void;
  }) => (
    <button type="button" onClick={() => aoTerminar({ passou: true, pontuacao: 1 })}>
      cumprir {fixo.missao}
    </button>
  ),
}));

const [primeira, segunda] = LICOES as [(typeof LICOES)[number], (typeof LICOES)[number]];

describe('TrilhaPagina', () => {
  it('lista os três níveis com as lições e aponta a primeira', async () => {
    render(<TrilhaPagina />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Trilha de improviso');
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(3);
    expect(screen.getByRole('heading', { name: /Nível 1: Pentatônica/ })).toBeInTheDocument();
    expect(await screen.findByTestId('continuar-trilha')).toHaveTextContent(
      `Começar: ${primeira.titulo}`,
    );
    expect(screen.getByTestId('diagnostico-trilha')).toHaveTextContent(
      'Faça o diagnóstico de 10 minutos',
    );
    expect(screen.getByRole('link', { name: primeira.titulo })).toHaveAttribute(
      'href',
      `#/trilha/${primeira.id}`,
    );
  });

  it('lição com treino: abaixo da meta pede outra tentativa; acima, conclui', async () => {
    render(<TrilhaPagina licaoId={primeira.id} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(primeira.titulo);
    expect(screen.getByTestId('pratica-licao')).toHaveTextContent(
      'Treino do braço (achar notas): 10 perguntas, meta de 80%.',
    );
    expect(screen.getByRole('link', { name: /Open Music Theory/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\//),
    );
    fireEvent.click(screen.getByRole('button', { name: 'errar braço' }));
    expect(screen.getByTestId('resultado-licao')).toHaveTextContent('Ainda não passou da meta');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    fireEvent.click(screen.getByRole('button', { name: 'acertar braço' }));
    expect(screen.getByTestId('resultado-licao')).toHaveTextContent('Lição concluída! +25 XP');
    expect(screen.getByRole('link', { name: `Próxima lição: ${segunda.titulo}` })).toHaveAttribute(
      'href',
      `#/trilha/${segunda.id}`,
    );
    expect(await screen.findByText(/✓ concluída/)).toBeInTheDocument();
    const ts = await listarTentativas(abrirBanco(), { exercicio: 'licao' });
    expect(ts.map((t) => t.alvo)).toContain(primeira.id);
  });

  it('depois de concluída, a lista mostra o selo e aponta a próxima', async () => {
    render(<TrilhaPagina />);
    expect(await screen.findByTestId('continuar-trilha')).toHaveTextContent(
      `Continuar: ${segunda.titulo}`,
    );
    expect(screen.getByText(/1 de \d+ lições concluídas/)).toBeInTheDocument();
  });

  it('lição com missão de jam conclui quando a missão é cumprida', async () => {
    render(<TrilhaPagina licaoId={segunda.id} />);
    expect(screen.getByTestId('pratica-licao')).toHaveTextContent(
      'Missão de jam: Só a pentatônica menor.',
    );
    fireEvent.click(screen.getByRole('button', { name: /cumprir/ }));
    expect(screen.getByTestId('resultado-licao')).toHaveTextContent('Lição concluída!');
    await waitFor(async () => {
      const ts = await listarTentativas(abrirBanco(), { exercicio: 'licao' });
      expect(ts.map((t) => t.alvo)).toContain(segunda.id);
    });
  });

  it('lição de ouvido e última lição', () => {
    const ouvido = LICOES.find((l) => l.pratica.tipo === 'ouvido');
    render(<TrilhaPagina licaoId={ouvido?.id} />);
    expect(screen.getByTestId('pratica-licao')).toHaveTextContent(/Treino de ouvido/);
    expect(screen.getByText(/^ouvido:/)).toBeInTheDocument();
  });

  it('a última lição volta para a trilha', () => {
    const ultima = LICOES.at(-1);
    render(<TrilhaPagina licaoId={ultima?.id} />);
    fireEvent.click(screen.getByRole('button', { name: /cumprir/ }));
    expect(screen.getByRole('link', { name: 'Voltar para a trilha' })).toBeInTheDocument();
  });

  it('id desconhecido mostra a lista', () => {
    render(<TrilhaPagina licaoId="nao-existe" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Trilha de improviso');
  });

  it('com diagnóstico no nível 2, a próxima lição é do nível 2 e o 1 fica opcional', async () => {
    await registrarTentativa(abrirBanco(), {
      exercicio: 'diagnostico',
      alvo: '2',
      resposta: null,
      acerto: true,
      latenciaMs: null,
      data: Date.now(),
    });
    render(<TrilhaPagina />);
    const nivel2 = LICOES.find((l) => l.nivel === 2);
    expect(await screen.findByTestId('continuar-trilha')).toHaveTextContent(
      `Continuar: ${nivel2?.titulo}`,
    );
    expect(screen.getByTestId('diagnostico-trilha')).toHaveTextContent(
      'você começa no nível 2; os níveis abaixo ficam como revisão opcional',
    );
    expect(screen.getByText(/opcional \(revisão\)/)).toBeInTheDocument();
  });
});
