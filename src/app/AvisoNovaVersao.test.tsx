import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AvisoNovaVersao } from './AvisoNovaVersao';
import { atualizar, estadoInicial } from './pwa-register.mock';

afterEach(() => {
  estadoInicial.novaVersao = false;
  atualizar.mockClear();
});

describe('AvisoNovaVersao', () => {
  it('não mostra nada sem novidade', () => {
    const { container } = render(<AvisoNovaVersao />);
    expect(container).toBeEmptyDOMElement();
  });

  it('com versão nova, "Atualizar" ativa o service worker novo e recarrega', () => {
    estadoInicial.novaVersao = true;
    render(<AvisoNovaVersao />);
    expect(screen.getByTestId('aviso-nova-versao')).toHaveTextContent('Nova versão disponível');
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }));
    expect(atualizar).toHaveBeenCalledWith(true);
  });

  it('"Depois" esconde o aviso sem atualizar', () => {
    estadoInicial.novaVersao = true;
    render(<AvisoNovaVersao />);
    fireEvent.click(screen.getByRole('button', { name: 'Depois' }));
    expect(screen.queryByTestId('aviso-nova-versao')).not.toBeInTheDocument();
    expect(atualizar).not.toHaveBeenCalled();
  });
});
