import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Detector,
  type Entrada,
  iniciarDetector,
  listarEntradas,
} from '../audio/input/detectorAltura';
import {
  abrirEntradaPreferida,
  lerEntradaPreferida,
  salvarEntradaPreferida,
} from '../audio/input/entradaPreferida';
import { CONFIG_PADRAO, Estabilizador, type Quadro } from '../audio/input/estabilizador';
import type { Canal } from '../audio/input/filtros';
import {
  fecharMicrofone,
  medir,
  microfoneEmUso,
  type TempoDeAbertura,
  temposDaAbertura,
  zerarTempos,
} from '../audio/input/microfone';
import { frequenciaParaNota, type NotaDetectada, nomeDoMidi, solfejoDaClasse } from '../core';
import {
  calcularPlacar,
  gerarAlvos,
  TENTATIVAS_MINIMAS,
  type Tentativa,
} from '../exercises/testeAltura';
import { BracoMini } from '../ui/BracoMini';
import { EsperandoMicrofone } from '../ui/EsperandoMicrofone';
import { MedidorCents } from '../ui/MedidorCents';
import { useMontado } from '../ui/useMontado';

const TEMPO_LIMITE_MS = 15000;
const PAUSA_ENTRE_ALVOS_MS = 700;

type Timbre = 'violao' | 'limpo' | 'drive' | 'interface-limpo' | 'interface-drive';
const ROTULO_TIMBRE: Record<Timbre, string> = {
  violao: 'Violão (microfone)',
  limpo: 'Guitarra limpa (amplificador + microfone)',
  drive: 'Guitarra com drive (amplificador + microfone)',
  'interface-limpo': 'Guitarra limpa (direto na interface)',
  'interface-drive': 'Guitarra com drive (direto na interface)',
};

interface Leitura {
  nota: NotaDetectada | null;
  frequencia: number;
  clareza: number;
  rmsCanais: readonly number[];
  rms: number;
}

function nomeCompleto(midi: number) {
  const nome = nomeDoMidi(midi);
  return `${solfejoDaClasse(nome.replace(/-?\d+$/, ''))} (${nome})`;
}

function mensagemDeErro(e: unknown): string {
  const nome = e instanceof Error ? e.name : '';
  if (nome === 'NotAllowedError')
    return 'Permissão do microfone negada. Libere o microfone para este site nas configurações do navegador.';
  if (nome === 'NotFoundError' || nome === 'OverconstrainedError')
    return 'Nenhuma entrada de áudio encontrada. Confira se o microfone ou a interface está ligado ao aparelho.';
  if (nome === 'NotReadableError')
    return 'A entrada de áudio está ocupada ou não respondeu. Feche outros programas que usam a interface e tente de novo.';
  return `Não foi possível abrir o microfone: ${e instanceof Error ? e.message : String(e)}`;
}

export function TesteMicrofone() {
  const montado = useMontado();
  const [abrindo, setAbrindo] = useState(false);
  const [tempos, setTempos] = useState<readonly TempoDeAbertura[]>([]);
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [info, setInfo] = useState<{ taxa: number; latenciaBase: number } | null>(null);
  const [entradas, setEntradas] = useState<Entrada[]>([]);
  const [idEntrada, setIdEntrada] = useState<string>('');
  const [nomeEntrada, setNomeEntrada] = useState<string>('');
  const [canal, setCanal] = useState<Canal>(() => lerEntradaPreferida().canal);
  const [filtrarZumbido, setFiltrarZumbido] = useState(() => lerEntradaPreferida().filtrarZumbido);
  const [canais, setCanais] = useState(1);

  const [quantidade, setQuantidade] = useState(30);
  const [timbre, setTimbre] = useState<Timbre>('violao');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000));
  const [indice, setIndice] = useState<number | null>(null);
  const [tentativas, setTentativas] = useState<Tentativa[]>([]);
  const [copiado, setCopiado] = useState(false);
  const [caminho, setCaminho] = useState<number[]>([]);

  const detectorRef = useRef<Detector | null>(null);
  const estabRef = useRef(new Estabilizador());
  const aguardandoDesde = useRef<number>(0);
  const indiceRef = useRef<number | null>(null);
  const ultimaUi = useRef(0);
  const caminhoRef = useRef<number[]>([]);

  const alvos = useMemo(() => gerarAlvos(seed, quantidade), [seed, quantidade]);
  const placar = useMemo(() => calcularPlacar(tentativas), [tentativas]);
  const alvoAtual = indice === null ? undefined : alvos[indice];

  const registrar = useCallback(
    (midiDetectado: number | null, latenciaMs: number | null, cents: number | null = null) => {
      const i = indiceRef.current;
      if (i === null) return;
      const alvo = alvos[i];
      if (!alvo) return;
      indiceRef.current = null; // trava até o próximo alvo
      const notasNoCaminho = caminhoRef.current;
      caminhoRef.current = [];
      setCaminho([]);
      setTentativas((ts) => [...ts, { alvo, midiDetectado, latenciaMs, notasNoCaminho, cents }]);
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
        const i = indiceRef.current;
        if (e.tipo !== 'nota' || i === null) continue;
        if (e.nota.midi === alvos[i]?.midi) {
          registrar(e.nota.midi, e.latenciaMs, e.nota.cents);
        } else {
          // Nota tocada no caminho (procurando a casa, corda solta soando): anota e continua.
          caminhoRef.current = [...caminhoRef.current, e.nota.midi];
          setCaminho(caminhoRef.current);
        }
      }
      if (indiceRef.current !== null && q.t - aguardandoDesde.current > TEMPO_LIMITE_MS) {
        registrar(caminhoRef.current.at(-1) ?? null, null);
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
        setLeitura({
          nota,
          frequencia: q.frequencia,
          clareza: q.clareza,
          rms: q.rms,
          rmsCanais: q.rmsCanais ?? [],
        });
      }
    },
    [registrar, alvos],
  );

  /** Sem id, abre a entrada escolhida da última vez (ou a padrão). */
  async function ligar(id?: string) {
    setErro(null);
    setAbrindo(true);
    zerarTempos();
    detectorRef.current?.parar();
    detectorRef.current = null;
    try {
      const ouvir = (q: Quadro) => aoQuadroRef.current(q);
      const d = id
        ? await iniciarDetector(ouvir, { idEntrada: id, canal, filtrarZumbido })
        : await abrirEntradaPreferida(ouvir);
      if (!montado.current) {
        d.parar();
        return;
      }
      d.definirCanal(canal); // o que a lista de canais mostra, mesmo se a entrada mudou
      detectorRef.current = d;
      if (id && d.entrada) salvarEntradaPreferida({ entrada: d.entrada });
      setCanais(d.canais);
      setInfo({ taxa: d.taxaAmostragem, latenciaBase: d.latenciaBaseMs });
      setIdEntrada(d.entrada?.id ?? id ?? '');
      setNomeEntrada(d.entrada?.nome ?? '');
      setEntradas(await medir('listar as entradas', listarEntradas));
      setTempos(temposDaAbertura());
      setLigado(true);
    } catch (e) {
      desligar();
      setErro(mensagemDeErro(e));
    } finally {
      setAbrindo(false);
    }
  }

  function desligar() {
    detectorRef.current?.parar();
    fecharMicrofone();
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

  // Já aberto (ou abrindo) por outra tela: volta a ouvir na hora, sem outro clique.
  const ligarRef = useRef(ligar);
  ligarRef.current = ligar;
  useEffect(() => {
    const t = setTimeout(() => {
      if (microfoneEmUso() && !detectorRef.current) void ligarRef.current();
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md) return;
    const atualizar = () => void listarEntradas().then(setEntradas);
    md.addEventListener('devicechange', atualizar);
    return () => md.removeEventListener('devicechange', atualizar);
  }, []);

  function trocarCanal(c: Canal) {
    setCanal(c);
    salvarEntradaPreferida({ canal: c });
    detectorRef.current?.definirCanal(c);
  }

  function trocarFiltro(ativo: boolean) {
    setFiltrarZumbido(ativo);
    salvarEntradaPreferida({ filtrarZumbido: ativo });
    detectorRef.current?.definirFiltroZumbido(ativo);
  }

  function trocarEntrada(id: string) {
    setIdEntrada(id);
    const entrada = entradas.find((e) => e.id === id);
    if (ligado) void ligar(id);
    else if (entrada) salvarEntradaPreferida({ entrada });
  }

  function iniciarTeste() {
    setTentativas([]);
    setCopiado(false);
    estabRef.current = new Estabilizador();
    indiceRef.current = 0;
    caminhoRef.current = [];
    setCaminho([]);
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
    entrada: nomeEntrada,
    canais,
    canal,
    filtroZumbido: filtrarZumbido,
    seed,
    navegador: navigator.userAgent,
    taxaAmostragem: info?.taxa,
    temposDaAberturaMs: tempos,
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
    caminho: tentativas
      .filter((t) => t.notasNoCaminho?.length)
      .map((t) => ({
        esperado: t.alvo.nome,
        ouvidas: (t.notasNoCaminho ?? []).map(nomeDoMidi),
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
        guitarra pelo microfone. Funciona com o microfone do PC ou do celular (violão, ou guitarra
        no amplificador) e com uma interface de áudio USB (guitarra plugada direto). Depois de
        ligar, escolha a entrada na lista: ela vale também para os treinos, a jam e a sessão. Num
        lugar silencioso o resultado é melhor.
      </p>

      <section aria-labelledby="titulo-afinador">
        <h2 id="titulo-afinador">1. Afinador</h2>
        {!ligado ? (
          <button type="button" onClick={() => void ligar()} disabled={abrindo}>
            Ligar microfone
          </button>
        ) : (
          <button type="button" onClick={desligar} disabled={abrindo}>
            Desligar microfone
          </button>
        )}
        {abrindo && (
          <p>
            <EsperandoMicrofone />
          </p>
        )}
        {entradas.length > 0 && (
          <p>
            <label>
              Entrada{' '}
              <select
                value={idEntrada}
                onChange={(e) => trocarEntrada(e.target.value)}
                disabled={abrindo}
              >
                {entradas.map((en) => (
                  <option key={en.id} value={en.id}>
                    {en.nome}
                  </option>
                ))}
              </select>
            </label>
          </p>
        )}
        {ligado && (
          <div className="controles">
            <label>
              Canal{' '}
              <select value={canal} onChange={(e) => trocarCanal(e.target.value as Canal)}>
                <option value="mistura">Mistura (1 + 2)</option>
                <option value="esquerdo">Entrada 1 (esquerdo)</option>
                <option value="direito">Entrada 2 (direito)</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={filtrarZumbido}
                onChange={(e) => trocarFiltro(e.target.checked)}
              />{' '}
              Filtrar zumbido da rede (60 Hz)
            </label>
          </div>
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
              <dt>Tempo para ligar</dt>
              <dd data-testid="tempo-abertura">
                {tempos.map((t) => `${t.parte}: ${(t.ms / 1000).toFixed(1)} s`).join('; ')}
              </dd>
              <dt>Volume analisado</dt>
              <dd>
                <progress max={0.3} value={Math.min(leitura?.rms ?? 0, 0.3)} aria-label="Volume" />
              </dd>
              {[0, 1].map((i) => (
                <Fragment key={i}>
                  <dt>Entrada {i + 1}</dt>
                  <dd>
                    {i < canais ? (
                      <progress
                        max={0.3}
                        value={Math.min(leitura?.rmsCanais[i] ?? 0, 0.3)}
                        aria-label={`Volume da entrada ${i + 1}`}
                      />
                    ) : (
                      'não disponível (entrada mono)'
                    )}
                  </dd>
                </Fragment>
              ))}
            </dl>
          </div>
        )}
      </section>

      <section aria-labelledby="titulo-teste">
        <h2 id="titulo-teste">2. Teste guiado (casas 0 a 12)</h2>
        <p>
          O app mostra uma posição no braço. Procure com calma: notas tocadas no caminho não contam
          como erro. Conta como acerto quando o alvo é ouvido em até {TEMPO_LIMITE_MS / 1000}{' '}
          segundos. Critério de aprovação: pelo menos 95% de acerto e tempo de reconhecimento
          mediano abaixo de 100 ms, em no mínimo {TENTATIVAS_MINIMAS} notas.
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
            <BracoMini corda={alvoAtual.corda} casa={alvoAtual.casa} />
            {caminho.length > 0 && (
              <p className="no-caminho">
                Ouvi no caminho: {caminho.map(nomeDoMidi).join(', ')}. Continue até achar o alvo.
              </p>
            )}
            <button
              type="button"
              onClick={() => registrar(caminhoRef.current.at(-1) ?? null, null)}
            >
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
              <li>Notas ouvidas no caminho: {placar.notasNoCaminho}</li>
              <li>
                Afinação do instrumento nos acertos:{' '}
                {placar.desvioCentsMediano === null
                  ? '—'
                  : Math.abs(placar.desvioCentsMediano) <= 10
                    ? `afinado (${placar.desvioCentsMediano} cents)`
                    : `${placar.desvioCentsMediano} cents (${placar.desvioCentsMediano < 0 ? 'abaixo' : 'acima'}), vale afinar`}
              </li>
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
