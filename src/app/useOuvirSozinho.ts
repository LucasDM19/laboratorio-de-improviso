import { useEffect, useRef } from 'react';
import { podeOuvirSozinho } from '../audio/input/entradaPreferida';

/** Ao abrir a tela, volta a ouvir sem outro clique, se a pessoa deixou o microfone ligado. */
export function useOuvirSozinho(ligar: () => void) {
  const ligarRef = useRef(ligar);
  ligarRef.current = ligar;
  useEffect(() => {
    let saiu = false;
    void podeOuvirSozinho().then((pode) => {
      if (pode && !saiu) ligarRef.current();
    });
    return () => {
      saiu = true;
    };
  }, []);
}
