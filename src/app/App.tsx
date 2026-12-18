import { intervalBetween } from '../core';

/** Tela provisória: confirma que app, núcleo musical e build estão ligados. */
export function App() {
  const exemplo = intervalBetween('A', 'C#');
  return (
    <main>
      <h1>Laboratório de Improviso</h1>
      <p>
        Em construção. Exemplo do núcleo musical: de Lá para Dó sustenido há uma{' '}
        <strong data-testid="intervalo-exemplo">{exemplo.nomePt}</strong>.
      </p>
    </main>
  );
}
