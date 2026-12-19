import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstalarApp } from './InstalarApp';

function eventoInstalacao(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt') as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = vi.fn(async () => {});
  e.userChoice = Promise.resolve({ outcome });
  return e;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('InstalarApp', () => {
  it('sem oferta do navegador, mostra como instalar pelo menu', () => {
    render(<InstalarApp />);
    expect(screen.getByTestId('dica-instalar')).toHaveTextContent('menu do navegador');
  });

  it('no iPhone, explica o caminho pelo Compartilhar', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)',
    );
    render(<InstalarApp />);
    expect(screen.getByTestId('dica-instalar')).toHaveTextContent('Compartilhar');
  });

  it('com a oferta, o botão abre a instalação e some quando aceita', async () => {
    render(<InstalarApp />);
    const e = eventoInstalacao('accepted');
    act(() => {
      window.dispatchEvent(e);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Instalar app' }));
    expect(e.prompt).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText(/Instalar app|Dica/)).not.toBeInTheDocument());
  });

  it('se recusar, volta para a dica', async () => {
    render(<InstalarApp />);
    act(() => {
      window.dispatchEvent(eventoInstalacao('dismissed'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Instalar app' }));
    expect(await screen.findByTestId('dica-instalar')).toBeInTheDocument();
  });

  it('some depois de instalado', () => {
    render(<InstalarApp />);
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(screen.queryByTestId('dica-instalar')).not.toBeInTheDocument();
  });

  it('não aparece quando já está aberto como app', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    const { container } = render(<InstalarApp />);
    expect(container).toBeEmptyDOMElement();
  });
});
