import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { secao } from '../content/carregar';
import { TIPOS_ACORDE, TIPOS_ESCALA, type TipoAcorde, type TipoEscala } from '../core';
import { BracoPagina, secaoDoLivro } from './BracoPagina';

const tocarNota = vi.fn((_midi: number) => Promise.resolve());
vi.mock('../audio/engine/notaAvulsa', () => ({ tocarNota: (m: number) => tocarNota(m) }));

describe('secaoDoLivro', () => {
  it('aponta cada escala e acorde para uma seção que existe no mapeamento', () => {
    for (const tipo of Object.keys(TIPOS_ESCALA) as TipoEscala[]) {
      expect(() => secao(secaoDoLivro({ familia: 'escala', tipo }))).not.toThrow();
    }
    for (const tipo of Object.keys(TIPOS_ACORDE) as TipoAcorde[]) {
      expect(() => secao(secaoDoLivro({ familia: 'acorde', tipo }))).not.toThrow();
    }
  });

  it('separa tríades de tétrades e pentatônicas de modos', () => {
    expect(secaoDoLivro({ familia: 'acorde', tipo: 'menor' })).toBe('triades');
    expect(secaoDoLivro({ familia: 'acorde', tipo: 'm7' })).toBe('tetrades');
    expect(secaoDoLivro({ familia: 'escala', tipo: 'pentatonica-menor' })).toBe(
      'harmonia-pentatonica',
    );
    expect(secaoDoLivro({ familia: 'escala', tipo: 'blues' })).toBe('melodia-blues');
    expect(secaoDoLivro({ familia: 'escala', tipo: 'dorico' })).toBe('modos');
    expect(secaoDoLivro({ familia: 'escala', tipo: 'menor-harmonica' })).toBe('escalas-menores');
  });
});

describe('BracoPagina', () => {
  it('começa na pentatônica menor de Lá e troca para um acorde', () => {
    render(<BracoPagina />);
    expect(screen.getByTestId('nome-conjunto')).toHaveTextContent(/pentatônica menor/);
    expect(screen.getByTestId('link-livro')).toHaveAttribute(
      'href',
      secao('harmonia-pentatonica').url,
    );
    fireEvent.change(screen.getByLabelText(/Escala ou acorde/), { target: { value: 'acorde:m7' } });
    expect(screen.getByTestId('nome-conjunto')).toHaveTextContent('Am7');
    expect(screen.getByTestId('link-livro')).toHaveAttribute('href', secao('tetrades').url);
  });

  it('muda a região e toca a nota clicada', () => {
    render(<BracoPagina />);
    fireEvent.change(screen.getByLabelText(/Região/), { target: { value: 'v' } });
    expect(screen.getAllByRole('button')).toHaveLength(6 * 4);
    fireEvent.click(screen.getByRole('button', { name: /^Corda 6, casa 5,/ }));
    expect(tocarNota).toHaveBeenCalledWith(45);
    expect(screen.getByTestId('ultima-casa')).toHaveTextContent('Corda 6, casa 5: Lá, grau 1');
  });
});
