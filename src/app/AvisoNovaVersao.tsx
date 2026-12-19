import { useRegisterSW } from 'virtual:pwa-register/react';

/** De quanto em quanto tempo o app aberto procura uma versão nova (além de ao voltar para a aba). */
export const INTERVALO_VERIFICACAO_MS = 60 * 60 * 1000;

/**
 * Aviso do app instalável (issue #28). Quando sai uma versão nova, mostra "Nova versão
 * disponível" com um botão para atualizar, em vez de exigir aba anônima ou Ctrl+F5. Não há aviso
 * de "pronto para offline": ele apareceria no meio do primeiro exercício e empurraria a tela.
 */
export function AvisoNovaVersao() {
  const {
    needRefresh: [novaVersao, setNovaVersao],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registro) {
      if (!registro) return;
      const verificar = () => {
        if (navigator.onLine) void registro.update();
      };
      setInterval(verificar, INTERVALO_VERIFICACAO_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') verificar();
      });
    },
  });

  if (novaVersao) {
    return (
      <div className="aviso-versao" role="status" data-testid="aviso-nova-versao">
        <span>Nova versão disponível.</span>
        <button type="button" onClick={() => void updateServiceWorker(true)}>
          Atualizar
        </button>
        <button type="button" className="secundario" onClick={() => setNovaVersao(false)}>
          Depois
        </button>
      </div>
    );
  }
  return null;
}
