import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SessaoPagina } from './SessaoPagina';

// As etapas reais já têm testes próprios; aqui elas viram botões que terminam na hora.
vi.mock('./TreinoBraco', () => ({
  TreinoBraco: (p: { fixo: { tipo: string; regiao: string }; aoTerminar: (r: object) => void }) => (
    <button type="button" onClick={() => p.aoTerminar({ acertos: 5, total: 6 })}>
      braço {p.fixo.tipo} {p.fixo.regiao}
    </button>
  ),
}));
vi.mock('./OuvidoPagina', () => ({
  OuvidoPagina: (p: { fixo: { tipo: string; nivel: number }; aoTerminar: (r: object) => void }) => (
    <button type="button" onClick={() => p.aoTerminar({ acertos: 3, total: 6 })}>
      ouvido {p.fixo.tipo} {p.fixo.nivel}
    </button>
  ),
}));

vi.mock('./JamPagina', () => ({
  JamPagina: (p: { fixo: { missao: string }; aoTerminar: (r: object) => void }) => (
    <button type="button" onClick={() => p.aoTerminar({ passou: true, pontuacao: 0.95 })}>
      jam {p.fixo.missao}
    </button>
  ),
}));

describe('SessaoPagina', () => {
  it('passa pelas quatro etapas e mostra o resumo com XP', async () => {
    render(<SessaoPagina />);
    const etapas = await screen.findByRole('list', { name: 'Etapas da sessão' });
    expect(etapas.querySelectorAll('li')).toHaveLength(4);
    fireEvent.click(await screen.findByRole('button', { name: /^braço nota/ }));
    expect(screen.getByRole('heading', { name: /^Etapa 2:/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^braço nota/ }));
    fireEvent.click(screen.getByRole('button', { name: 'ouvido intervalo-melodico 1' }));
    expect(screen.getByRole('heading', { name: /^Etapa 4: Jam:/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^jam / }));
    expect(screen.getByRole('heading', { name: 'Sessão concluída!' })).toBeInTheDocument();
    // 13 acertos e 5 erros: 130 + 15 XP, mais 40 da missão cumprida
    expect(screen.getByTestId('resumo-sessao')).toHaveTextContent(
      '13 de 18 certas · missão cumprida · +185 XP',
    );
    expect(etapas.querySelectorAll('li.feita')).toHaveLength(4);
    expect(etapas).toHaveTextContent('cumprida, 95%');
  });
});
