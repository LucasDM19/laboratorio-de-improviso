interface Props {
  cents: number | null;
}

/** Ponteiro de afinação de −50 a +50 cents. A informação também vem em texto (não só cor). */
export function MedidorCents({ cents }: Props) {
  const posicao = cents === null ? 50 : 50 + cents;
  const afinado = cents !== null && Math.abs(cents) <= 5;
  const texto =
    cents === null
      ? 'sem nota'
      : afinado
        ? 'afinado'
        : cents < 0
          ? `${cents} cents (baixo)`
          : `+${cents} cents (alto)`;
  return (
    <div className="medidor">
      <meter
        className="sr-only"
        min={-50}
        max={50}
        value={cents ?? 0}
        aria-label="Desvio de afinação"
      >
        {texto}
      </meter>
      <div className="medidor-trilho" aria-hidden="true">
        <span className="medidor-centro" />
        <span
          className={`medidor-ponteiro${afinado ? ' afinado' : ''}`}
          style={{ left: `${posicao}%`, opacity: cents === null ? 0.2 : 1 }}
        />
      </div>
      <p className="medidor-texto">{texto}</p>
    </div>
  );
}
