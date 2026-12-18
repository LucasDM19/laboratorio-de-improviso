import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('mostra o título e o exemplo do núcleo musical', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Laboratório de Improviso' })).toBeInTheDocument();
    expect(screen.getByTestId('intervalo-exemplo')).toHaveTextContent('3ª maior');
  });

  it('abre a página do teste do microfone pela rota', () => {
    window.location.hash = '#/teste-microfone';
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Teste do microfone' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ligar microfone' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Começar teste' })).toBeDisabled();
  });

  it('abre a base de blues pela rota e mostra os 12 compassos em Lá', () => {
    window.location.hash = '#/base';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Base de blues' })).toBeInTheDocument();
    const grade = screen.getByRole('list', { name: 'Progressão de 12 compassos' });
    expect(grade.querySelectorAll('li')).toHaveLength(12);
    expect(grade).toHaveTextContent('A7');
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeInTheDocument();
  });
});
