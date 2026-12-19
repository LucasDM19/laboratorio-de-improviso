import { useEffect, useMemo, useRef, useState } from 'react';
import { type Estatisticas, MotorDeBase } from '../audio/engine/base';
import { ESTILOS, type IdEstilo, progressaoDoEstilo, TONS } from '../core';

const META_SEGUNDOS = 5 * 60;

/** Por onde começar a improvisar em cada estilo. */
const DICA: Record<IdEstilo, (tom: string) => string> = {
  blues: (tom) => `Comece pela pentatônica menor de ${tom} (ou a escala blues).`,
  rock: (tom) => `Comece pela pentatônica maior de ${tom}; o vi pede a menor relativa.`,
  bossa: (tom) => `Comece pela escala maior de ${tom} e mire nas 3ªs e 7ªs de cada acorde.`,
};

function mmss(segundos: number) {
  const m = Math.floor(segundos / 60);
  const s = Math.floor(segundos % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function BasesPagina() {
  const [estilo, setEstilo] = useState<IdEstilo>('blues');
  const [tom, setTom] = useState('A');
  const [bpm, setBpm] = useState(ESTILOS.blues.bpm);
  const [shuffle, setShuffle] = useState(ESTILOS.blues.shuffle);
  const [quickChange, setQuickChange] = useState(false);
  const [tocando, setTocando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [compassoAtual, setCompassoAtual] = useState<number | null>(null);
  const [voltas, setVoltas] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [estat, setEstat] = useState<Estatisticas>({ eventos: 0, atrasados: 0, piorAtrasoMs: 0 });

  const motor = useRef<MotorDeBase | null>(null);
  const inicio = useRef(0);
  const compassos = useMemo(
    () => progressaoDoEstilo(estilo, tom, { quickChange }),
    [estilo, tom, quickChange],
  );

  useEffect(() => {
    motor.current?.definirCompassos(compassos);
  }, [compassos]);
  useEffect(() => {
    motor.current?.definirEstilo(estilo);
  }, [estilo]);
  useEffect(() => {
    if (tocando) motor.current?.definirBpm(bpm);
  }, [bpm, tocando]);
  useEffect(() => {
    motor.current?.definirShuffle(shuffle);
  }, [shuffle]);

  useEffect(() => {
    if (!tocando) return;
    const id = setInterval(() => {
      setSegundos((performance.now() - inicio.current) / 1000);
      if (motor.current) setEstat(motor.current.estatisticas);
    }, 500);
    return () => clearInterval(id);
  }, [tocando]);

  useEffect(() => () => motor.current?.parar(), []);

  function trocarEstilo(novo: IdEstilo) {
    setEstilo(novo);
    setBpm(ESTILOS[novo].bpm);
    setShuffle(ESTILOS[novo].shuffle);
    setCompassoAtual(null);
  }

  async function tocar() {
    motor.current ??= new MotorDeBase();
    setVoltas(0);
    setSegundos(0);
    setCarregando(true);
    try {
      await motor.current.tocar({
        estilo,
        compassos,
        bpm,
        shuffle,
        aoCompasso: (i) => {
          setCompassoAtual(i);
          if (i === 0) setVoltas((v) => v + 1);
        },
      });
    } finally {
      setCarregando(false);
    }
    inicio.current = performance.now();
    setTocando(true);
  }

  function parar() {
    motor.current?.parar();
    if (motor.current) setEstat(motor.current.estatisticas);
    setTocando(false);
    setCompassoAtual(null);
  }

  const passou = segundos >= META_SEGUNDOS && estat.atrasados === 0;
  const atual = compassoAtual === null ? undefined : compassos[compassoAtual];
  const proximo =
    compassoAtual === null ? undefined : compassos[(compassoAtual + 1) % compassos.length];

  return (
    <>
      <h1>Bases para tocar junto</h1>
      <p>
        Bateria, percussão e piano gravados, gerados no navegador. Escolha o estilo, o tom e o
        andamento e improvise por cima. {DICA[estilo](tom)}
      </p>

      <div className="controles">
        <label>
          Estilo{' '}
          <select value={estilo} onChange={(e) => trocarEstilo(e.target.value as IdEstilo)}>
            {Object.values(ESTILOS).map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tom{' '}
          <select value={tom} onChange={(e) => setTom(e.target.value)}>
            {TONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Andamento{' '}
          <input
            type="range"
            min={60}
            max={180}
            step={2}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
          />{' '}
          <output>{bpm} bpm</output>
        </label>
        <label>
          <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />{' '}
          Shuffle
        </label>
        {estilo === 'blues' && (
          <label>
            <input
              type="checkbox"
              checked={quickChange}
              onChange={(e) => setQuickChange(e.target.checked)}
            />{' '}
            Quick change
          </label>
        )}
        {tocando ? (
          <button type="button" onClick={parar}>
            Parar
          </button>
        ) : (
          <button type="button" onClick={() => void tocar()} disabled={carregando}>
            {carregando ? 'Carregando sons…' : 'Tocar'}
          </button>
        )}
      </div>

      <p className="descricao-estilo">{ESTILOS[estilo].descricao}</p>
      <ol className="grade-blues" aria-label={`Progressão de ${compassos.length} compassos`}>
        {compassos.map((c, i) => (
          <li
            key={c.numero}
            aria-current={compassoAtual === i ? 'step' : undefined}
            className={compassoAtual === i ? 'atual' : undefined}
          >
            <span className="grade-numero">{c.numero}</span>
            <span className="grade-cifra">{c.cifra}</span>
          </li>
        ))}
      </ol>
      <p data-testid="compasso-atual" aria-live="off">
        {atual && proximo
          ? `Compasso ${(compassoAtual ?? 0) + 1} · volta ${voltas} · agora ${atual.cifra}, depois ${proximo.cifra}`
          : 'Parado'}
      </p>

      <details>
        <summary>Medição técnica</summary>
        <ul>
          <li>Tempo tocando: {mmss(segundos)}</li>
          <li>Eventos agendados: {estat.eventos}</li>
          <li data-testid="atrasados">
            Eventos atrasados: {estat.atrasados}
            {estat.atrasados > 0 && ` (pior: ${Math.round(estat.piorAtrasoMs)} ms)`}
          </li>
        </ul>
        <p className={passou ? 'ok' : undefined}>
          {passou
            ? 'Aprovado: 5 minutos sem eventos atrasados.'
            : `Meta: ${mmss(META_SEGUNDOS)} tocando sem eventos atrasados.`}
        </p>
      </details>
    </>
  );
}
