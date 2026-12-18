import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('mostra o título e o exemplo do núcleo musical', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Laboratório de Improviso' })).toBeInTheDocument();
    expect(screen.getByTestId('intervalo-exemplo')).toHaveTextContent('3ª maior');
  });
});
