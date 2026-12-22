import { useEffect, useRef } from 'react';
import type { Detector } from '../audio/input/detectorAltura';

/** Diz qual entrada o app está ouvindo e mostra o volume, para notar logo a entrada errada. */
export function OuvindoEntrada({ detector }: { detector: Detector | null }) {
  const barra = useRef<HTMLProgressElement>(null);
  useEffect(() => {
    if (!detector) return;
    const t = setInterval(() => {
      if (barra.current) barra.current.value = Math.min(detector.volume(), 0.3);
    }, 60);
    return () => clearInterval(t);
  }, [detector]);
  if (!detector) return null;
  return (
    <span className="ouvindo-entrada">
      Ouvindo: <strong>{detector.entrada?.nome || 'entrada padrão'}</strong>{' '}
      <progress ref={barra} max={0.3} value={0} aria-label="Volume da entrada" />{' '}
      <span className="legenda">
        A barra não mexe quando você toca? Escolha outra entrada no{' '}
        <a href="#/teste-microfone">teste do microfone</a>.
      </span>
    </span>
  );
}
