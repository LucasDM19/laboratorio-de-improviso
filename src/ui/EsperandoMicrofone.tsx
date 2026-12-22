import { useEffect, useState } from 'react';

/** Sem resposta do navegador por este tempo, a pessoa precisa saber o que conferir. */
export const ESPERA_ATE_DICA_MS = 3000;

/**
 * Aparece enquanto o navegador não responde ao pedido de microfone. O pedido pode ficar parado
 * sem erro nenhum (aviso de permissão ignorado ou escondido, interface de áudio travada), e sem
 * isto o botão parece não fazer nada.
 */
export function EsperandoMicrofone() {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDemorou(true), ESPERA_ATE_DICA_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <span role="status">
      Abrindo o microfone…
      {demorou &&
        ' O navegador ainda não respondeu. Procure o aviso de permissão perto do endereço do site e permita o microfone. Se não houver aviso, feche outros programas que usam a interface de áudio e recarregue a página.'}
    </span>
  );
}
