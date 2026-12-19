import { useEffect, useState } from 'react';

/** O evento `beforeinstallprompt` (Chrome, Edge, Samsung Internet) ainda não está nos tipos do DOM. */
interface EventoInstalacao extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function abertoComoApp(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function ehIphone(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

/**
 * Botão "Instalar app" da página inicial (issue #35). Aparece quando o navegador oferece a
 * instalação; onde ele não oferece, mostra como instalar pelo menu. Some quando já está instalado.
 */
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalacao | null>(null);
  const [instalado, setInstalado] = useState(abertoComoApp);

  useEffect(() => {
    const aoOferecer = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalacao);
    };
    const aoInstalar = () => {
      setInstalado(true);
      setEvento(null);
    };
    window.addEventListener('beforeinstallprompt', aoOferecer);
    window.addEventListener('appinstalled', aoInstalar);
    return () => {
      window.removeEventListener('beforeinstallprompt', aoOferecer);
      window.removeEventListener('appinstalled', aoInstalar);
    };
  }, []);

  if (instalado) return null;

  if (evento) {
    const instalar = async () => {
      await evento.prompt();
      const { outcome } = await evento.userChoice;
      // O evento só vale uma vez; se a pessoa recusar, o navegador oferece de novo mais tarde.
      setEvento(null);
      if (outcome === 'accepted') setInstalado(true);
    };
    return (
      <p className="instalar">
        <button type="button" onClick={() => void instalar()}>
          Instalar app
        </button>{' '}
        Abre pelo ícone e funciona sem internet.
      </p>
    );
  }

  return (
    <p className="instalar dica" data-testid="dica-instalar">
      {ehIphone()
        ? 'Dica: para instalar no iPhone, toque em Compartilhar e depois em "Adicionar à Tela de Início".'
        : 'Dica: dá para instalar o app pelo menu do navegador (⋮ > "Instalar app" ou "Adicionar à tela inicial").'}
    </p>
  );
}
