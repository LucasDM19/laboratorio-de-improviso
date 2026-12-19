import { useEffect, useMemo, useRef, useState } from 'react';
import { MotorDeBase } from '../audio/engine/base';
import { type Detector, iniciarDetector } from '../audio/input/detectorAltura';
import { Estabilizador, type Quadro } from '../audio/input/estabilizador';
import { ESTILOS, type IdEstilo, posicoesDoConjunto, progressaoDoEstilo, TONS } from '../core';
import {
  alvosDoCompasso,
  type NotaDaJam,
  type ResumoDaJam,
  registrarNota,
  resumirJam,
} from '../exercises/jam';
import { Braco, type Rotulo } from '../ui/Braco';
import { REGIOES } from './BracoPagina';

type ChaveRegiao = keyof typeof REGIOES;
type EstadoMicrofone = 'desligado' | 'ligado' | 'erro';

/** Atraso entre a nota soar e o estabilizador confirmá-la, além da janela do detector. */
const ATRASO_ESTABILIZADOR_MS = 50;
/** Um ataque até este tempo antes da nota confirmada marca o instante real em que ela soou. */
const JANELA_ATAQUE_MS = 150;

/**
 * Jam guiada (issue #37): a base toca, o braço mostra as notas do acorde da vez (cheias) e as
 * do próximo (contorno), e o app ouve a guitarra e registra cada nota com o acorde em que caiu.
 */
export function JamPagina() {
  const [estilo, setEstilo] = useState<IdEstilo>('blues');
  const [tom, setTom] = useState('A');
  const [bpm, setBpm] = useState(ESTILOS.blues.bpm);
  const [regiao, setRegiao] = useState<ChaveRegiao>('v');
  const [rotulo, setRotulo] = useState<Rotulo>('grau');
  const [tocando, setTocando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [microfone, setMicrofone] = useState<EstadoMicrofone>('desligado');
  const [compassoAtual, setCompassoAtual] = useState<number | null>(null);
  const [soando, setSoando] = useState<number | null>(null);
  const [ultima, setUltima] = useState<NotaDaJam | null>(null);
  const [resumo, setResumo] = useState<ResumoDaJam | null>(null);

  const motor = useRef<MotorDeBase | null>(null);
  const detector = useRef<Detector | null>(null);
  const estab = useRef(new Estabilizador());
  const notas = useRef<NotaDaJam[]>([]);
  const inicio = useRef(0);
  const ultimoAtaque = useRef<number | null>(null);

  const compassos = useMemo(() => progressaoDoEstilo(estilo, tom), [estilo, tom]);
  const indice = compassoAtual ?? 0;
  const atual = compassos[indice] ?? compassos[0];
  const proximo = compassos[(indice + 1) % compassos.length];
  const { casaMin, casaMax } = REGIOES[regiao];
  const alvos = useMemo(() => (atual ? alvosDoCompasso(atual) : null), [atual]);
  const alvosProximo = useMemo(() => (proximo ? alvosDoCompasso(proximo) : null), [proximo]);
  const marcadas = useMemo(
    () => (alvos ? posicoesDoConjunto(alvos, { casaMin, casaMax }) : []),
    [alvos, casaMin, casaMax],
  );
  const proximas = useMemo(
    () => (alvosProximo ? posicoesDoConjunto(alvosProximo, { casaMin, casaMax }) : []),
    [alvosProximo, casaMin, casaMax],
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
  useEffect(
    () => () => {
      motor.current?.parar();
      detector.current?.parar();
    },
    [],
  );

  const aoQuadro = useRef<(q: Quadro) => void>(() => {});
  aoQuadro.current = (q: Quadro) => {
    for (const e of estab.current.processar(q)) {
      if (e.tipo === 'ataque') {
        ultimoAtaque.current = e.t;
        continue;
      }
      if (!tocando) continue;
      // O instante em que a nota soou: o ataque, se houve um logo antes; senão, desconta o atraso.
      const ataque = ultimoAtaque.current;
      const soou =
        ataque !== null && e.t - ataque <= JANELA_ATAQUE_MS
          ? ataque
          : e.t - ATRASO_ESTABILIZADOR_MS;
      const instante = soou - (detector.current?.latenciaBaseMs ?? 0);
      const batidas = motor.current?.batidasNoInstante(instante) ?? null;
      const n = registrarNota(e.nota.midi, instante - inicio.current, batidas, compassos);
      notas.current.push(n);
      setUltima(n);
    }
    const agora = estab.current.midiAtual;
    if (agora !== soando) setSoando(agora);
  };

  function trocarEstilo(novo: IdEstilo) {
    setEstilo(novo);
    setBpm(ESTILOS[novo].bpm);
  }

  async function ligarMicrofone() {
    try {
      detector.current = await iniciarDetector((q) => aoQuadro.current(q));
      estab.current = new Estabilizador();
      setMicrofone('ligado');
    } catch {
      setMicrofone('erro');
    }
  }

  async function comecar() {
    setResumo(null);
    setUltima(null);
    notas.current = [];
    setCarregando(true);
    try {
      if (!detector.current) await ligarMicrofone();
      motor.current ??= new MotorDeBase();
      await motor.current.tocar({
        estilo,
        compassos,
        bpm,
        shuffle: ESTILOS[estilo].shuffle,
        aoCompasso: setCompassoAtual,
      });
    } finally {
      setCarregando(false);
    }
    inicio.current = performance.now();
    setTocando(true);
  }

  function parar() {
    motor.current?.parar();
    detector.current?.parar();
    detector.current = null;
    setMicrofone('desligado');
    setTocando(false);
    setCompassoAtual(null);
    setSoando(null);
    setResumo(resumirJam(notas.current));
  }

  return (
    <>
      <h1>Jam guiada</h1>
      <p>
        A base toca e o braço mostra as notas do acorde da vez (pontos cheios) e as do próximo
        acorde (contorno tracejado). Mire nas notas cheias, principalmente quando o acorde muda.
      </p>
      <p className="legenda-jam">
        Use fone de ouvido ou uma interface de áudio: pelo microfone do celular, o som da base
        também é ouvido e atrapalha a leitura das notas.
      </p>

      <div className="controles">
        <label>
          Estilo{' '}
          <select
            value={estilo}
            onChange={(e) => trocarEstilo(e.target.value as IdEstilo)}
            disabled={tocando}
          >
            {Object.values(ESTILOS).map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tom{' '}
          <select value={tom} onChange={(e) => setTom(e.target.value)} disabled={tocando}>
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
          Região{' '}
          <select value={regiao} onChange={(e) => setRegiao(e.target.value as ChaveRegiao)}>
            {(Object.keys(REGIOES) as ChaveRegiao[]).map((r) => (
              <option key={r} value={r}>
                {REGIOES[r].nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Mostrar{' '}
          <select value={rotulo} onChange={(e) => setRotulo(e.target.value as Rotulo)}>
            <option value="grau">graus</option>
            <option value="nota">notas</option>
          </select>
        </label>
        {tocando ? (
          <button type="button" onClick={parar}>
            Parar
          </button>
        ) : (
          <button type="button" onClick={() => void comecar()} disabled={carregando}>
            {carregando ? 'Preparando…' : 'Começar jam'}
          </button>
        )}
      </div>
      {microfone === 'erro' && (
        <p className="feedback dica" role="status">
          Não deu para abrir o microfone. A base toca e o braço mostra os alvos, mas suas notas não
          serão registradas.
        </p>
      )}

      {atual && proximo && alvos && (
        <div className="jam-acordes" data-testid="acordes-jam">
          <span>
            Agora <span className="agora">{atual.cifra}</span> ({alvos.graus.join(' ')})
          </span>
          <span className="depois">
            Depois <strong>{proximo.cifra}</strong>
          </span>
          {tocando && (
            <span>
              Compasso {indice + 1} de {compassos.length}
            </span>
          )}
        </div>
      )}

      <Braco
        casaMin={casaMin}
        casaMax={casaMax}
        marcadas={marcadas}
        proximas={proximas}
        tocadas={soando === null ? [] : [soando]}
        rotulo={rotulo}
        rotuloAcessivel={`Notas de ${atual?.cifra ?? ''} e do próximo acorde`}
      />

      <p data-testid="ultima-nota" aria-live="polite">
        {ultima
          ? `Você tocou ${ultima.nome}: ${ultima.doAcorde ? 'nota do acorde' : 'nota de passagem'} (grau ${ultima.grau} de ${ultima.cifra}).`
          : tocando && microfone === 'ligado'
            ? 'Ouvindo…'
            : ''}
      </p>

      {resumo && (
        <section aria-labelledby="titulo-resumo-jam" data-testid="resumo-jam">
          <h2 id="titulo-resumo-jam">Como foi</h2>
          {resumo.notas === 0 ? (
            <p>Nenhuma nota registrada nesta jam.</p>
          ) : (
            <ul>
              <li>{resumo.notas} notas tocadas</li>
              <li>{Math.round((resumo.fracaoDoAcorde ?? 0) * 100)}% eram notas do acorde da vez</li>
              <li>
                Graus mais tocados:{' '}
                {resumo.grausMaisTocados
                  .slice(0, 4)
                  .map((g) => `${g.grau} (${g.vezes})`)
                  .join(', ')}
              </li>
            </ul>
          )}
        </section>
      )}
    </>
  );
}
