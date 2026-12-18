import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Detector, iniciarDetector } from '../audio/input/detectorAltura';
import { CONFIG_PADRAO, Estabilizador, type Quadro } from '../audio/input/estabilizador';
import { frequenciaParaNota, type NotaDetectada, nomeDoMidi, solfejoDaClasse } from '../core';
import {
  calcularPlacar,
  gerarAlvos,
  TENTATIVAS_MINIMAS,
  type Tentativa,
} from '../exercises/testeAltura';
import { MedidorCents } from '../ui/MedidorCents';

const TEMPO_LIMITE_MS = 6000;
const PAUSA_ENTRE_ALVOS_MS = 700;

type Timbre = 'limpo' | 'drive' | 'violao';
const ROTULO_TIMBRE: Record<Timbre, string> = {
  limpo: 'Guitarra limpa',
  drive: 'Guitarra com drive',
  violao: 'Violão',
};

interface Leitura {
  nota: NotaDetectada | null;
  frequencia: number;
  clareza: number;
  rms: number;
}

function nomeCompleto(midi: number) {
  const nome = nomeDoMidi(midi);
  return `${solfejoDaClasse(nome.replace(/-?\d+$/, ''))} (${nome})`;
}

export function TesteMicrofone() {
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [info, setInfo] = useState<{ taxa: number; latenciaBase: number } | null>(null);

  const [quantidade, setQuantidade] = useState(30);
  const [timbre, setTimbre] = useState<Timbre>('limpo');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000));
  const [indice, setIndice] = useState<number | null>(null);
  const [tentativas, setTentativas] = useState<Tentativa[]>([]);
  const [copiado, setCopiado] = useState(false);

  const detectorRef = useRef<Detector | null>(null);
  const estabRef = useRef(new Estabilizador());
  const aguardandoDesde = useRef<number>(0);
  const indiceRef = useRef<number | null>(null);
  const ultimaUi = useRef(0);

  const alvos = useMemo(() => gerarAlvos(seed, quantidade), [seed, quantidade]);
  const placar = useMemo(() => calcularPlacar(tentativas), [tentativas]);
  const alvoAtual = indice === null ? undefined : alvos[indice];

  const registrar = useCallback(
    (midiDetectado: number | null, latenciaMs: number | null) => {
      const i = indiceRef.current;
      if (i === null) return;
      const alvo = alvos[i];
      if (!alvo) return;
      indiceRef.current = null; // trava até o próximo alvo
      setTentativas((ts) => [...ts, { alvo, midiDetectado, latenciaMs }]);
      setTimeout(() => {
        const proximo = i + 1 < alvos.length ? i + 1 : null;
        indiceRef.current = proximo;
        aguardandoDesde.current = performance.now();
        setIndice(proximo);
      }, PAUSA_ENTRE_ALVOS_MS);
    },
    [alvos],
  );

  const aoQuadro = useCallback(
    (q: Quadro) => {
      const eventos = estabRef.current.processar(q);
      for (const e of eventos) {
        if (e.tipo === 'nota' && indiceRef.current !== null) {
          registrar(e.nota.midi, e.latenciaMs);
        }
      }
      if (indiceRef.current !== null && q.t - aguardandoDesde.current > TEMPO_LIMITE_MS) {
        registrar(null, null);
      }
      // Atualiza a tela no máximo ~20 vezes por segundo.
      if (q.t - ultimaUi.current > 50) {
        ultimaUi.current = q.t;
        const valida = q.clareza >= CONFIG_PADRAO.clarezaMinima && q.rms >= CONFIG_PADRAO.rmsMinimo;
        let nota: NotaDetectada | null = null;
        if (valida && q.frequencia > 0) {
          const midi = estabRef.current.midiAtual;
          nota = midi === null ? null : { ...frequenciaParaNota(q.frequencia), midi };
        }
        setLeitura({ nota, frequencia: q.frequencia, clareza: q.clareza, rms: q.rms });
      }
    },
    [registrar],
  );

  async function ligar() {
    setErro(null);
    try {
      const d = await iniciarDetector((q) => aoQuadroRef.current(q));
      detectorRef.current = d;
      setInfo({ taxa: d.taxaAmostragem, latenciaBase: d.latenciaBaseMs });
      setLigado(true);
    } catch (e) {
      setErro(
        e instanceof Error && e.name === 'NotAllowedError'
          ? 'Permissão do microfone negada. Libere o microfone para este site nas configurações do navegador.'
          : `Não foi possível abrir o microfone: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  function desligar() {
    detectorRef.current?.parar();
    detectorRef.current = null;
    indiceRef.current = null;
    setIndice(null);
    setLigado(false);
    setLeitura(null);
  }

  const aoQuadroRef = useRef(aoQuadro);
  useEffect(() => {
    aoQuadroRef.current = aoQuadro;
  }, [aoQuadro]);
  useEffect(() => () => detectorRef.current?.parar(), []);

  function iniciarTeste() {
    setTentativas([]);
    setCopiado(false);
    estabRef.current = new Estabilizador();
    indiceRef.current = 0;
    aguardandoDesde.current = performance.now();
    setIndice(0);
  }

  function novoSorteio() {
    setSeed(Math.floor(Math.random() * 1_000_000));
    setTentativas([]);
  }

  const terminou = indice === null && tentativas.length === alvos.length && alvos.length > 0;

  const relatorio = {
    data: new Date().toISOString(),
    timbre: ROTULO_TIMBRE[timbre],
    seed,
    navegador: navigator.userAgent,
    taxaAmostragem: info?.taxa,
    latenciaBaseMs: info ? Math.round(info.latenciaBase) : undefined,
    config: CONFIG_PADRAO,
    placar: { ...placar, taxaAcerto: Math.round(placar.taxaAcerto * 1000) / 10 },
    erros: tentativas
      .filter((t) => t.midiDetectado !== t.alvo.midi)
      .map((t) => ({
        corda: t.alvo.corda,
        casa: t.alvo.casa,
        esperado: t.alvo.nome,
        detectado: t.midiDetectado === null ? null : nomeDoMidi(t.midiDetectado),
      })),
  };

  async function copiar() {
    await navigator.clipboard.writeText(JSON.stringify(relatorio, null, 2));
    setCopiado(true);
  }

  return (
    <>
      <h1>Teste do microfone</h1>
      <p>
        Este é o teste técnico da issue #3: verificar se o app reconhece bem as notas da sua
        guitarra pelo microfone. Use um fone de ouvido ou deixe a guitarra perto do microfone, num
        lugar silencioso.
      </p>

      <section aria-labelledby="titulo-afinador">
        <h2 id="titulo-afinador">1. Afinador</h2>
        {!ligado ? (
          <button type="button" onClick={ligar}>
            Ligar microfone
          </button>
        ) : (
          <button type="button" onClick={desligar}>
            Desligar microfone
          </button>
        )}
        {erro && (
          <p role="alert" className="erro">
            {erro}
          </p>
        )}
        {ligado && (
          <div className="afinador" aria-live="off">
            <p className="nota-grande" data-testid="nota-atual">
              {leitura?.nota ? nomeCompleto(leitura.nota.midi) : '—'}
            </p>
            <MedidorCents cents={leitura?.nota ? leitura.nota.cents : null} />
            <dl className="dados">
              <dt>Frequência</dt>
              <dd>
                {leitura && leitura.frequencia > 0 ? `${leitura.frequencia.toFixed(1)} Hz` : '—'}
              </dd>
              <dt>Clareza</dt>
              <dd>{leitura ? leitura.clareza.toFixed(2) : '—'}</dd>
              <dt>Volume</dt>
              <dd>
                <progress max={0.3} value={Math.min(leitura?.rms ?? 0, 0.3)} aria-label="Volume" />
              </dd>
            </dl>
          </div>
        )}
      </section>

      <section aria-labelledby="titulo-teste">
        <h2 id="titulo-teste">2. Teste guiado (casas 0 a 12)</h2>
        <p>
          O app mostra uma posição no braço. Toque a nota uma vez, de forma clara, e espere a
          próxima. Critério de aprovação: pelo menos 95% de acerto e tempo de reconhecimento mediano
          abaixo de 100 ms, em no mínimo {TENTATIVAS_MINIMAS} notas.
        </p>
        <div className="controles">
          <label>
            Timbre{' '}
            <select value={timbre} onChange={(e) => setTimbre(e.target.value as Timbre)}>
              {(Object.keys(ROTULO_TIMBRE) as Timbre[]).map((t) => (
                <option key={t} value={t}>
                  {ROTULO_TIMBRE[t]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Notas{' '}
            <select value={quantidade} onChange={(e) => setQuantidade(Number(e.target.value))}>
              {[20, 30, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={iniciarTeste} disabled={!ligado || indice !== null}>
            {tentativas.length ? 'Recomeçar teste' : 'Começar teste'}
          </button>
          <button type="button" onClick={novoSorteio} disabled={indice !== null}>
            Sortear outras notas
          </button>
        </div>
        {!ligado && <p>Ligue o microfone acima para começar.</p>}

        {alvoAtual && (
          <div className="alvo" aria-live="polite">
            <p>
              Nota {(indice ?? 0) + 1} de {alvos.length}
            </p>
            <p className="nota-grande" data-testid="alvo">
              Corda {alvoAtual.corda}, casa {alvoAtual.casa}
            </p>
            <p>{nomeCompleto(alvoAtual.midi)}</p>
            <button type="button" onClick={() => registrar(null, null)}>
              Pular
            </button>
          </div>
        )}

        {tentativas.length > 0 && (
          <div className="placar" aria-live="polite">
            <h3>{terminou ? 'Resultado' : 'Placar parcial'}</h3>
            <ul>
              <li>
                Acertos: {placar.acertos} de {placar.total} ({Math.round(placar.taxaAcerto * 100)}%)
              </li>
              <li>Erros de oitava: {placar.errosDeOitava}</li>
              <li>Sem detecção: {placar.semDeteccao}</li>
              <li>
                Tempo de reconhecimento: mediana{' '}
                {placar.latenciaMedianaMs === null
                  ? '—'
                  : `${Math.round(placar.latenciaMedianaMs)} ms`}
                , 90% abaixo de{' '}
                {placar.latenciaP90Ms === null ? '—' : `${Math.round(placar.latenciaP90Ms)} ms`}
              </li>
              {info && <li>Atraso fixo estimado do áudio: {Math.round(info.latenciaBase)} ms</li>}
            </ul>
            {terminou && (
              <>
                <p className={placar.aprovado ? 'ok' : 'erro'}>
                  {placar.aprovado
                    ? 'Aprovado no critério da issue #3.'
                    : 'Não atingiu o critério da issue #3.'}
                </p>
                <button type="button" onClick={copiar}>
                  {copiado ? 'Copiado!' : 'Copiar resultado'}
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}
