import { useEffect, useMemo, useRef, useState } from 'react';
import { MotorDeBase } from '../audio/engine/base';
import type { Detector } from '../audio/input/detectorAltura';
import { abrirEntradaPreferida } from '../audio/input/entradaPreferida';
import { Estabilizador, type Quadro } from '../audio/input/estabilizador';
import { type Gravador, iniciarGravacao, podeGravar } from '../audio/input/gravador';
import { MISSOES, type Missao } from '../content/missoes';
import {
  DEGRAUS,
  ESTILOS,
  type IdDegrau,
  type IdEstilo,
  posicoesDoConjunto,
  progressaoDoEstilo,
  TONS,
} from '../core';
import {
  alvosDoCompasso,
  antesDeTroca,
  avisoDeTroca,
  BATIDAS_POR_COMPASSO,
  escalaDoMapa,
  type NotaDaJam,
  notasComuns,
  type ResumoDaJam,
  registrarNota,
  resumirJam,
} from '../exercises/jam';
import { avaliarMissao, bpmDaTentativa, type ResultadoMissao } from '../exercises/missoes';
import { xpDaTentativa } from '../progress/pontuacao';
import {
  abrirBanco,
  listarTentativas,
  pedirArmazenamentoPersistente,
  registrarTentativa,
  salvarGravacao,
} from '../storage';
import { Braco, type Rotulo } from '../ui/Braco';
import { EsperandoMicrofone } from '../ui/EsperandoMicrofone';
import { OuvindoEntrada } from '../ui/OuvindoEntrada';
import { useMontado } from '../ui/useMontado';
import { REGIOES } from './BracoPagina';

type ChaveRegiao = keyof typeof REGIOES;
type EstadoMicrofone = 'desligado' | 'abrindo' | 'ligado' | 'erro';
/** Mapa fixo: a escala fica parada e só as notas do acorde acendem por cima (issue #47). */
type Mapa = 'fixo' | 'acorde';

/** Atraso entre a nota soar e o estabilizador confirmá-la, além da janela do detector. */
const ATRASO_ESTABILIZADOR_MS = 50;
/** Um ataque até este tempo antes da nota confirmada marca o instante real em que ela soou. */
const JANELA_ATAQUE_MS = 150;

export interface PropsJamPagina {
  /** Na sessão de hoje: a missão já vem escolhida. */
  fixo?: { missao: string };
  aoTerminar?: (resultado: { passou: boolean; pontuacao: number }) => void;
}

const bpmDaMissao = (m: Missao) => m.andamento?.inicial ?? m.bpm ?? ESTILOS[m.estilo].bpm;

/**
 * O que vai para o diário: a guitarra com a base junto (issue #45). A base entra atrasada pelo
 * caminho de ida e volta do som (saída até o ouvido, entrada da guitarra), que é o atraso com que
 * a guitarra chega em relação ao que se ouvia. Se a mistura falhar, grava só a guitarra.
 */
function fluxoParaGravar(detector: Detector, motor: MotorDeBase | null): MediaStream {
  try {
    const base = motor?.fluxoDeSaida();
    if (!base) return detector.fluxoParaGravar;
    const atraso = motor ? motor.latenciaDeSaidaS() + detector.latenciaBaseMs / 1000 : 0;
    return detector.misturarParaGravar(base, atraso);
  } catch {
    return detector.fluxoParaGravar;
  }
}

/**
 * Jam guiada (issues #37 e #38): a base toca, o braço mostra as notas do acorde da vez (cheias)
 * e as do próximo (contorno), e o app ouve a guitarra e registra cada nota com o acorde em que
 * caiu. Numa missão, a jam dura algumas voltas e termina com a pontuação explicada.
 */
export function JamPagina({ fixo, aoTerminar }: PropsJamPagina = {}) {
  const inicial = fixo ? MISSOES.find((m) => m.id === fixo.missao) : undefined;
  const [missaoId, setMissaoId] = useState(inicial?.id ?? '');
  const [estilo, setEstilo] = useState<IdEstilo>(inicial?.estilo ?? 'blues');
  const [tom, setTom] = useState<string>(inicial?.tom ?? 'A');
  const [degrau, setDegrau] = useState<IdDegrau>(inicial?.degrau ?? 'completa');
  const [bpm, setBpm] = useState(inicial ? bpmDaMissao(inicial) : ESTILOS.blues.bpm);
  const [mapa, setMapa] = useState<Mapa>('fixo');
  const [contagem, setContagem] = useState<{ cifra: string; faltam: number } | null>(null);
  const [regiao, setRegiao] = useState<ChaveRegiao>('v');
  const [rotulo, setRotulo] = useState<Rotulo>('grau');
  const [tocando, setTocando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const montado = useMontado();
  const [microfone, setMicrofone] = useState<EstadoMicrofone>('desligado');
  const [compassoAtual, setCompassoAtual] = useState<number | null>(null);
  const [soando, setSoando] = useState<number | null>(null);
  const [ultima, setUltima] = useState<NotaDaJam | null>(null);
  const [resumo, setResumo] = useState<ResumoDaJam | null>(null);
  const [resultado, setResultado] = useState<ResultadoMissao | null>(null);
  const [volta, setVolta] = useState(0);
  const [gravar, setGravar] = useState(true);
  const [gravacao, setGravacao] = useState<'nenhuma' | 'gravando' | 'salva' | 'erro'>('nenhuma');
  const missao = MISSOES.find((m) => m.id === missaoId);
  const banco = useMemo(() => abrirBanco(), []);

  const motor = useRef<MotorDeBase | null>(null);
  const detector = useRef<Detector | null>(null);
  const estab = useRef(new Estabilizador());
  const notas = useRef<NotaDaJam[]>([]);
  const inicio = useRef(0);
  const ultimoAtaque = useRef<number | null>(null);
  const voltaAtual = useRef(0);
  const pararRef = useRef<() => void>(() => {});
  const continuar = useRef<HTMLButtonElement>(null);
  const gravador = useRef<Gravador | null>(null);

  const compassos = useMemo(
    () => progressaoDoEstilo(estilo, tom, { degrau }),
    [estilo, tom, degrau],
  );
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
  // O próximo acorde e as notas comuns só aparecem no compasso antes da troca, para não poluir.
  const trocaChegando = antesDeTroca(indice, compassos);
  const proximas = useMemo(
    () =>
      alvosProximo && trocaChegando ? posicoesDoConjunto(alvosProximo, { casaMin, casaMax }) : [],
    [alvosProximo, trocaChegando, casaMin, casaMax],
  );
  const comuns = useMemo(
    () => (atual && proximo && trocaChegando ? notasComuns(atual, proximo) : undefined),
    [atual, proximo, trocaChegando],
  );
  const fundo = useMemo(
    () =>
      mapa === 'fixo' ? posicoesDoConjunto(escalaDoMapa(estilo, tom), { casaMin, casaMax }) : [],
    [mapa, estilo, tom, casaMin, casaMax],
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
    if (!tocando) setContagem(null);
  }, [tocando]);
  useEffect(
    () => () => {
      motor.current?.parar();
      gravador.current?.cancelar();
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

  /** Andamento da missão: nas que sobem, depende de quantas vezes ela já foi cumprida. */
  async function ajustarAndamento(m: Missao) {
    setBpm(bpmDaMissao(m));
    if (!m.andamento) return;
    try {
      const ts = await listarTentativas(banco, { exercicio: `jam:${m.criterio.tipo}` });
      setBpm(bpmDaTentativa(m, ESTILOS[m.estilo].bpm, ts));
    } catch {
      // Sem IndexedDB, fica no andamento inicial.
    }
  }

  // Na sessão de hoje a missão já vem escolhida: ajusta o andamento ao abrir.
  const ajustarInicial = useRef(inicial);
  // biome-ignore lint/correctness/useExhaustiveDependencies: só ao abrir a página
  useEffect(() => {
    if (ajustarInicial.current) void ajustarAndamento(ajustarInicial.current);
  }, []);

  function escolherMissao(id: string) {
    setMissaoId(id);
    setResultado(null);
    setResumo(null);
    const m = MISSOES.find((x) => x.id === id);
    if (!m) return;
    setEstilo(m.estilo);
    setTom(m.tom);
    setDegrau(m.degrau);
    void ajustarAndamento(m);
  }

  /**
   * Contagem para a troca (issue #47), a cada tempo que soa: vem do mesmo relógio que troca o
   * acorde na tela, para o "1" aparecer sempre logo antes da troca.
   */
  const compassosTocando = useRef(compassos);
  compassosTocando.current = compassos;
  function aoTempo(i: number, tempo: number) {
    const aviso = avisoDeTroca(i * BATIDAS_POR_COMPASSO + tempo, compassosTocando.current);
    setContagem(aviso && { cifra: aviso.proximo.cifra, faltam: aviso.faltam });
  }

  /** Conta as voltas da forma; numa missão, para sozinho ao fim da última. */
  function aoCompasso(i: number) {
    setCompassoAtual(i);
    if (i !== 0) return;
    voltaAtual.current++;
    if (missao && voltaAtual.current > missao.voltas) {
      pararRef.current();
      return;
    }
    setVolta(voltaAtual.current);
  }

  async function ligarMicrofone() {
    setMicrofone('abrindo');
    try {
      const d = await abrirEntradaPreferida((q) => aoQuadro.current(q));
      if (!montado.current) {
        d.parar();
        return;
      }
      detector.current = d;
      estab.current = new Estabilizador();
      setMicrofone('ligado');
    } catch {
      setMicrofone('erro');
    }
  }

  async function comecar() {
    setResumo(null);
    setResultado(null);
    setUltima(null);
    setVolta(0);
    voltaAtual.current = 0;
    notas.current = [];
    setCarregando(true);
    try {
      if (!detector.current) await ligarMicrofone();
      // Saiu da jam antes de o navegador responder: a base não começa sozinha.
      if (!montado.current) return;
      motor.current ??= new MotorDeBase();
      await motor.current.tocar({
        estilo,
        compassos,
        bpm,
        shuffle: ESTILOS[estilo].shuffle,
        aoCompasso,
        aoTempo,
      });
    } finally {
      setCarregando(false);
    }
    inicio.current = performance.now();
    setTocando(true);
    setGravacao('nenhuma');
    if (gravar && detector.current && podeGravar()) {
      gravador.current = iniciarGravacao(fluxoParaGravar(detector.current, motor.current));
      if (gravador.current) setGravacao('gravando');
    }
  }

  /** Fecha a gravação e guarda no diário, com o que se sabe da jam. */
  async function guardarGravacao(info: { pontuacao?: number }) {
    const g = gravador.current;
    gravador.current = null;
    if (!g) return;
    try {
      const { dados, duracaoMs } = await g.parar();
      await salvarGravacao(banco, dados, {
        data: Date.now(),
        duracaoMs,
        titulo: missao ? missao.titulo : `Jam livre · ${ESTILOS[estilo].nome} em ${tom}`,
        estilo,
        tom,
        bpm,
        notas: notas.current.length,
        ...(missao ? { missao: missao.id } : {}),
        ...(info.pontuacao !== undefined ? { pontuacao: info.pontuacao } : {}),
      });
      void pedirArmazenamentoPersistente();
      setGravacao('salva');
    } catch {
      setGravacao('erro');
    }
  }

  function parar() {
    const fim = motor.current?.batidasNoInstante(performance.now()) ?? 0;
    motor.current?.parar();
    // A gravação fecha antes de soltar o microfone, senão o fim se perde.
    const r = missao ? avaliarMissao(missao, notas.current, compassos, fim) : null;
    void guardarGravacao(r ? { pontuacao: r.pontuacao } : {}).finally(() => {
      detector.current?.parar();
      detector.current = null;
    });
    setMicrofone('desligado');
    setTocando(false);
    setCompassoAtual(null);
    setSoando(null);
    setResumo(resumirJam(notas.current));
    if (!missao || !r) return;
    setResultado(r);
    registrarTentativa(banco, {
      exercicio: `jam:${missao.criterio.tipo}`,
      alvo: missao.id,
      resposta: `${Math.round(r.pontuacao * 100)}%`,
      acerto: r.passou,
      latenciaMs: null,
      data: Date.now(),
      detalhes: { pontuacao: r.pontuacao, notas: notas.current.length, estilo, tom, bpm },
    })
      .then(() => ajustarAndamento(missao))
      .catch(() => {
        // Sem IndexedDB a jam continua, só não guarda.
      });
    setTimeout(() => continuar.current?.focus(), 0);
  }
  pararRef.current = parar;

  return (
    <>
      {!fixo && (
        <>
          <h1>Jam guiada</h1>
          <p>
            A base toca e o braço mostra as notas do acorde da vez (pontos cheios) por cima da
            escala, que fica parada (pontos claros). No compasso antes de cada troca aparecem a
            contagem, as notas do próximo acorde (contorno tracejado) e as que servem nos dois (anel
            dourado). Está difícil acompanhar? Baixe o andamento ou comece pela progressão "Um
            acorde só". Escolha uma missão para ter um objetivo e uma pontuação no fim.
          </p>
        </>
      )}
      <p className="legenda-jam">
        Use fone de ouvido ou uma interface de áudio: pelo microfone do celular, o som da base
        também é ouvido e atrapalha a leitura das notas.
      </p>

      <div className="controles">
        {!fixo && (
          <label>
            Missão{' '}
            <select
              value={missaoId}
              onChange={(e) => escolherMissao(e.target.value)}
              disabled={tocando}
            >
              <option value="">Jam livre</option>
              {[1, 2, 3].map((nivel) => (
                <optgroup key={nivel} label={`Nível ${nivel}`}>
                  {MISSOES.filter((m) => m.nivel === nivel).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.titulo}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        )}
        <label>
          Estilo{' '}
          <select
            value={estilo}
            onChange={(e) => trocarEstilo(e.target.value as IdEstilo)}
            disabled={tocando || missao !== undefined}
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
          <select
            value={tom}
            onChange={(e) => setTom(e.target.value)}
            disabled={tocando || missao !== undefined}
          >
            {TONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Progressão{' '}
          <select
            value={degrau}
            onChange={(e) => setDegrau(e.target.value as IdDegrau)}
            disabled={tocando || missao !== undefined}
          >
            {(Object.keys(DEGRAUS) as IdDegrau[]).map((d) => (
              <option key={d} value={d}>
                {DEGRAUS[d].nome}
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
          Mapa{' '}
          <select value={mapa} onChange={(e) => setMapa(e.target.value as Mapa)}>
            <option value="fixo">escala parada + acorde</option>
            <option value="acorde">só o acorde</option>
          </select>
        </label>
        <label>
          Mostrar{' '}
          <select value={rotulo} onChange={(e) => setRotulo(e.target.value as Rotulo)}>
            <option value="grau">graus</option>
            <option value="nota">notas</option>
          </select>
        </label>
        {podeGravar() && (
          <label>
            <input
              type="checkbox"
              checked={gravar}
              onChange={(e) => setGravar(e.target.checked)}
              disabled={tocando}
            />{' '}
            Gravar no diário
          </label>
        )}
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
      {missao && (
        <section className="missao" aria-labelledby="titulo-missao" data-testid="missao">
          <h2 id="titulo-missao">Missão: {missao.titulo}</h2>
          <p>{missao.descricao}</p>
          <p className="legenda-jam">
            Dica: {missao.dica} Dura {missao.voltas} {missao.voltas === 1 ? 'volta' : 'voltas'} da
            forma; meta de {Math.round(missao.meta * 100)}%.
          </p>
          {missao.andamento && (
            <p className="legenda-jam" data-testid="andamento-missao">
              Andamento de hoje: {bpm} bpm.
              {bpm < missao.andamento.alvo
                ? ` Sobe ${missao.andamento.passo} bpm a cada vez que você cumprir, até ${missao.andamento.alvo}.`
                : ' Você chegou ao andamento final desta missão.'}
            </p>
          )}
        </section>
      )}
      {microfone === 'abrindo' && (
        <p className="feedback dica">
          <EsperandoMicrofone />
        </p>
      )}
      {microfone === 'ligado' && (
        <p>
          <OuvindoEntrada detector={detector.current} />
        </p>
      )}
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
          {tocando && contagem !== null ? (
            <span className="contagem" data-testid="contagem-troca">
              {contagem.cifra} em <strong>{contagem.faltam}</strong>
            </span>
          ) : (
            <span className="depois">
              Depois <strong>{proximo.cifra}</strong>
            </span>
          )}
          {tocando && (
            <span>
              Compasso {indice + 1} de {compassos.length}
              {missao && volta > 0 && ` · volta ${volta} de ${missao.voltas}`}
            </span>
          )}
        </div>
      )}

      <Braco
        casaMin={casaMin}
        casaMax={casaMax}
        marcadas={marcadas}
        proximas={proximas}
        fundo={fundo}
        {...(comuns ? { comuns } : {})}
        tocadas={soando === null ? [] : [soando]}
        rotulo={rotulo}
        rotuloAcessivel={`Notas de ${atual?.cifra ?? ''} e do próximo acorde`}
      />

      {gravacao !== 'nenhuma' && (
        <p data-testid="gravacao" className="legenda-jam">
          {gravacao === 'gravando'
            ? '● Gravando'
            : gravacao === 'salva'
              ? 'Gravação salva no '
              : 'Não deu para salvar a gravação.'}
          {gravacao === 'salva' && <a href="#/diario">diário</a>}
          {gravacao === 'salva' && '.'}
        </p>
      )}
      <p data-testid="ultima-nota" aria-live="polite">
        {ultima
          ? `Você tocou ${ultima.nome}: ${ultima.doAcorde ? 'nota do acorde' : 'nota de passagem'} (grau ${ultima.grau} de ${ultima.cifra}).`
          : tocando && microfone === 'ligado'
            ? 'Ouvindo…'
            : ''}
      </p>

      {resultado && missao && (
        <section
          aria-labelledby="titulo-resultado"
          data-testid="resultado-missao"
          className={`resultado-missao ${resultado.passou ? 'certo' : 'errado'}`}
        >
          <h2 id="titulo-resultado">
            {resultado.passou ? 'Missão cumprida!' : 'Ainda não foi desta vez'} ·{' '}
            {Math.round(resultado.pontuacao * 100)}%
          </h2>
          <p>{resultado.explicacao}</p>
          {resultado.sugestao && <p>{resultado.sugestao}</p>}
          <p data-testid="xp-missao">
            +{xpDaTentativa({ acerto: resultado.passou, exercicio: 'jam:' })} XP
          </p>
          {aoTerminar && (
            <button
              type="button"
              ref={continuar}
              onClick={() =>
                aoTerminar({ passou: resultado.passou, pontuacao: resultado.pontuacao })
              }
            >
              Continuar
            </button>
          )}
        </section>
      )}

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
