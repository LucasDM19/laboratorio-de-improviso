import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BracoMini } from './BracoMini';

describe('BracoMini', () => {
  it('descreve a posição para leitores de tela', () => {
    render(<BracoMini corda={3} casa={5} />);
    expect(screen.getByRole('img', { name: 'Corda 3, casa 5' })).toBeInTheDocument();
  });
});
