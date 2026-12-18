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
});
