import { useEffect, useMemo, useRef, useState } from 'react';
import { BaseBlues, type Estatisticas } from '../audio/engine/baseBlues';
import { blues12 } from '../core';

const TONS = ['A', 'E', 'G', 'C', 'D', 'F', 'Bb'];
const META_SEGUNDOS = 5 * 60;

function mmss(segundos: number) {
  const m = Math.floor(segundos / 60);
  const s = Math.floor(segundos % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function BaseBluesPagina() {
  const [tom, setTom] = useState('A');
  const [bpm, setBpm] = useState(90);
  const [shuffle, setShuffle] = useState(true);
  const [quickChange, setQuickChange] = useState(false);
  const [tocando, setTocando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [compassoAtual, setCompassoAtual] = useState<number | null>(null);
  const [voltas, setVoltas] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [estat, setEstat] = useState<Estatisticas>({ eventos: 0, atrasados: 0, piorAtrasoMs: 0 });

  const motor = useRef<BaseBlues | null>(null);
  const inicio = useRef(0);
  const compassos = useMemo(() => blues12(tom, { quickChange }), [tom, quickChange]);

  useEffect(() => {
    motor.current?.definirCompassos(compassos);
  }, [compassos]);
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

  async function tocar() {
    motor.current ??= new BaseBlues();
    setVoltas(0);
    setSegundos(0);
    setCarregando(true);
    try {
      await motor.current.tocar({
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

  return (
    <>
      <h1>Base de blues</h1>
      <p>
        Teste técnico da issue #4: uma base de blues de 12 compassos gerada no navegador, com
        bateria e piano gravados (baixo boogie na mão esquerda e acordes na direita). Toque junto
        com a pentatônica do tom escolhido.
      </p>

      <div className="controles">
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
        <label>
          <input
            type="checkbox"
            checked={quickChange}
            onChange={(e) => setQuickChange(e.target.checked)}
          />{' '}
          Quick change
        </label>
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

      <ol className="grade-blues" aria-label="Progressão de 12 compassos">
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
        {compassoAtual === null ? 'Parado' : `Compasso ${compassoAtual + 1} · volta ${voltas}`}
      </p>

      <section aria-labelledby="titulo-medicao">
        <h2 id="titulo-medicao">Medição</h2>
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
            : `Critério da issue #4: ${mmss(META_SEGUNDOS)} tocando sem eventos atrasados.`}
        </p>
      </section>
    </>
  );
}
