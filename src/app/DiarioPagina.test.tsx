import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { abrirBanco, listarGravacoes, salvarGravacao } from '../storage';
import { DiarioPagina } from './DiarioPagina';

const audio = (bytes: number) =>
  ({ type: 'audio/webm', arrayBuffer: async () => new ArrayBuffer(bytes) }) as unknown as Blob;

beforeAll(() => {
  URL.createObjectURL = () => 'blob:teste';
  URL.revokeObjectURL = () => {};
});

afterEach(async () => {
  await abrirBanco().gravacoes.clear();
});

async function semear() {
  const db = abrirBanco();
  await salvarGravacao(db, audio(2048), {
    data: new Date('2026-12-01T20:00:00').getTime(),
    duracaoMs: 65_000,
    titulo: 'Só a pentatônica menor',
    estilo: 'blues',
    tom: 'A',
    bpm: 90,
    notas: 30,
    missao: 'pentatonica-menor-blues-a',
    pontuacao: 0.72,
  });
  await salvarGravacao(db, audio(1024), {
    data: new Date('2026-12-19T20:00:00').getTime(),
    duracaoMs: 90_000,
    titulo: 'Jam livre · Bossa nova em C',
    estilo: 'bossa',
    tom: 'C',
    bpm: 130,
    notas: 1,
  });
}

describe('DiarioPagina', () => {
  it('sem gravações, aponta para a jam', async () => {
    render(<DiarioPagina />);
    expect(await screen.findByTestId('diario-vazio')).toHaveTextContent('Nenhuma gravação ainda');
  });

  it('lista da mais recente para a primeira, com espaço usado', async () => {
    await semear();
    render(<DiarioPagina />);
    const itens = await screen.findAllByRole('listitem');
    expect(itens).toHaveLength(2);
    expect(itens[0]).toHaveTextContent('Jam livre · Bossa nova em C');
    expect(itens[0]).toHaveTextContent('1:30 · 1 nota');
    expect(itens[1]).toHaveTextContent('Só a pentatônica menor');
    expect(itens[1]).toHaveTextContent('missão 72%');
    expect(screen.getByTestId('espaco')).toHaveTextContent('2 gravações · 3 KB no aparelho');
    expect(screen.getByLabelText('Ouvir: Só a pentatônica menor')).toHaveAttribute(
      'src',
      'blob:teste',
    );
  });

  it('compara a primeira com a mais recente', async () => {
    await semear();
    render(<DiarioPagina />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Comparar a primeira com a mais recente' }),
    );
    const c = screen.getByTestId('comparacao');
    expect(c).toHaveTextContent('Primeira: Só a pentatônica menor');
    expect(c).toHaveTextContent('Mais recente: Jam livre · Bossa nova em C');
    expect(screen.getByLabelText('Primeira gravação')).toBeInTheDocument();
  });

  it('apagar pede confirmação na própria linha', async () => {
    await semear();
    render(<DiarioPagina />);
    const [apagarPrimeiro] = await screen.findAllByRole('button', { name: 'Apagar' });
    fireEvent.click(apagarPrimeiro as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Manter' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    fireEvent.click(screen.getAllByRole('button', { name: 'Apagar' })[0] as HTMLElement);
    fireEvent.click(screen.getByRole('button', { name: 'Apagar de vez' }));
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(1));
    expect((await listarGravacoes(abrirBanco())).map((g) => g.titulo)).toEqual([
      'Só a pentatônica menor',
    ]);
  });
});
