import { useEffect, useRef } from 'react';

/** Diz se o componente ainda está na tela, para descartar o que chega depois de um await. */
export function useMontado() {
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  return montado;
}
