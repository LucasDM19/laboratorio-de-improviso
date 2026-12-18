interface Props {
  corda: number;
  casa: number;
  casas?: number;
}

const MARCAS = [3, 5, 7, 9, 12];

/**
 * Desenho simples do braço visto de frente, com a 1ª corda (Mi agudo) em cima,
 * como numa tablatura. Destaca uma posição.
 */
export function BracoMini({ corda, casa, casas = 12 }: Props) {
  const larguraCasa = 40;
  const espacoCorda = 18;
  const margemX = 34;
  const margemY = 14;
  const largura = margemX + larguraCasa * casas + 10;
  const altura = margemY * 2 + espacoCorda * 5 + 16;
  const yCorda = (c: number) => margemY + (c - 1) * espacoCorda;
  const xCasa = (n: number) => margemX + n * larguraCasa;
  const xNota = casa === 0 ? margemX - 16 : xCasa(casa) - larguraCasa / 2;

  return (
    <svg
      className="braco-mini"
      viewBox={`0 0 ${largura} ${altura}`}
      role="img"
      aria-label={`Corda ${corda}, casa ${casa}`}
    >
      {MARCAS.filter((m) => m <= casas).map((m) => (
        <circle
          key={m}
          cx={xCasa(m) - larguraCasa / 2}
          cy={yCorda(3.5)}
          r={m === 12 ? 5 : 4}
          className="braco-marca"
        />
      ))}
      {Array.from({ length: casas + 1 }, (_, n) => (
        <line
          // biome-ignore lint/suspicious/noArrayIndexKey: trastes são fixos
          key={n}
          x1={xCasa(n)}
          x2={xCasa(n)}
          y1={yCorda(1)}
          y2={yCorda(6)}
          className={n === 0 ? 'braco-pestana' : 'braco-traste'}
        />
      ))}
      {[1, 2, 3, 4, 5, 6].map((c) => (
        <g key={c}>
          <text x={4} y={yCorda(c) + 4} className="braco-rotulo">
            {c}
          </text>
          <line
            x1={xCasa(0)}
            x2={xCasa(casas)}
            y1={yCorda(c)}
            y2={yCorda(c)}
            className="braco-corda"
            strokeWidth={0.8 + c * 0.35}
          />
        </g>
      ))}
      {Array.from({ length: casas }, (_, i) => i + 1)
        .filter((n) => MARCAS.includes(n) || n === 1)
        .map((n) => (
          <text
            key={n}
            x={xCasa(n) - larguraCasa / 2}
            y={altura - 4}
            textAnchor="middle"
            className="braco-rotulo"
          >
            {n}
          </text>
        ))}
      <circle cx={xNota} cy={yCorda(corda)} r={7.5} className="braco-alvo" />
    </svg>
  );
}
