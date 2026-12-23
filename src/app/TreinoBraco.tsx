import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tocarNota } from '../audio/engine/notaAvulsa';
import type { Detector } from '../audio/input/detectorAltura';
import { abrirEntradaPreferida } from '../audio/input/entradaPreferida';
import { Estabilizador, type Quadro } from '../audio/input/estabilizador';
import { fecharMicrofone, microfoneEmUso } from '../audio/input/microfone';
import {
  nomeDoMidi,
  type PosicaoComGrau,
  posicoesDaClasse,
  posicoesDoConjunto,
  solfejoDaClasse,
  type TipoAcorde,
} from '../core';
import {
  avaliarArpejo,
  avaliarIntervalo,
  avaliarNota,
  cifrasDosTipos,
  descreverAlvo,
  gerarPerguntas,
  nomeDoIntervalo,
  type Pergunta,
  posicoesDoMidi,
  type TipoExercicio,
} from '../exercises/braco';
import { type Apoio, apoioDoArpejo } from '../progress/apoio';
import { XP_ACERTO, XP_ERRO } from '../progress/pontuacao';
import { abrirBanco, registrarTentativa } from '../storage';
import { Braco } from '../ui/Braco';
import { EsperandoMicrofone } from '../ui/EsperandoMicrofone';
import { OuvindoEntrada } from '../ui/OuvindoEntrada';
import { useMontado } from '../ui/useMontado';
import { REGIOES } from './BracoPagina';
import { carregarRevisao } from './revisao';

const QUANTIDADE = 10;
const TEMPO_LIMITE_MS = 20_000;

const TIPOS: Record<TipoExercicio, string> = {
  nota: 'Achar a nota',
  intervalo: 'Tocar o intervalo',
  arpejo: 'Tocar o arpejo',
};
type ChaveRegiao = keyof typeof REGIOES;
type Via = 'clique' | 'microfone';

interface Resultado {
  acerto: boolean;
  latenciaMs: number | null;
}

/** Quais notas do arpejo ficam à vista: as do apoio e as que a pessoa já tocou. */
function notaAVista(indice: number, passo: number, apoio: Apoio) {
  return apoio === 'todas' || indice < passo || (apoio === 'raiz' && indice === 0);
}

/** Casas que respondem a pergunta, para mostrar depois da resposta. */
function respostaNoBraco(p: Pergunta): PosicaoComGrau[] {
  if (p.tipo === 'nota') {
    return posicoesDaClasse(p.classe, p.regiao).map((x) => ({ ...x, grau: '1', tonica: true }));
  }
  if (p.tipo === 'intervalo') {
    const grau = nomeDoIntervalo(p.intervalo).split(' ')[0] ?? '';
    return posicoesDoMidi(p.midiAlvo, p.regiao).map((x) => ({
      ...x,
      midi: p.midiAlvo,
      classe: nomeDoMidi(p.midiAlvo).replace(/-?\d+$/, ''),
      grau,
      tonica: false,
    }));
  }
  return posicoesDoConjunto({ notas: p.notas, graus: p.graus }, p.regiao);
}

function descreverItemBraco(tipo: TipoExercicio, item: string) {
  if (tipo === 'nota') return solfejoDaClasse(item);
  if (tipo === 'intervalo') return nomeDoIntervalo(item);
  return item;
}

function mediana(valores: number[]) {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? (v[m] as number) : ((v[m - 1] as number) + (v[m] as number)) / 2;
}

export interface PropsTreinoBraco {
  /** Na "Sessão de hoje": exercício já escolhido, sem os controles. */
  fixo?: {
    tipo: TipoExercicio;
    regiao: ChaveRegiao;
    quantidade: number;
    /** Nos arpejos: só estes tipos de acorde (padrão: todos). */
    acordes?: readonly TipoAcorde[] | undefined;
  };
  aoTerminar?: (resultado: { acertos: number; total: number }) => void;
}

export function TreinoBraco({ fixo, aoTerminar }: PropsTreinoBraco = {}) {
  const [tipo, setTipo] = useState<TipoExercicio>(fixo?.tipo ?? 'nota');
  const [regiao, setRegiao] = useState<ChaveRegiao>(fixo?.regiao ?? 'v');
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [indice, setIndice] = useState(0);
  const [passo, setPasso] = useState(0);
  const [errosNaPergunta, setErrosNaPergunta] = useState(0);
  /** Quanto cada acorde da rodada mostra no braço, pelo histórico de quem toca. */
  const [apoios, setApoios] = useState<ReadonlyMap<string, Apoio>>(new Map());
  /** Pediu para ver as notas que estavam escondidas: não conta como acerto. */
  const [ajuda, setAjuda] = useState(false);
  const [respondida, setRespondida] = useState(false);
  const [feedback, setFeedback] = useState<{
    texto: string;
    tom: 'certo' | 'errado' | 'dica';
  } | null>(null);
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [revisar, setRevisar] = useState<string[]>([]);
  const montado = useMontado();
  const [microfone, setMicrofone] = useState<'desligado' | 'abrindo' | 'ligado' | 'erro'>(
    'desligado',
  );
  const inicio = useRef(0);
  const caminho = useRef<number[]>([]);
  const detector = useRef<Detector | null>(null);
  const estab = useRef(new Estabilizador());
  const proxima = useRef<HTMLButtonElement>(null);
  const banco = useMemo(() => abrirBanco(), []);

  const pergunta = perguntas[indice];
  const apoio: Apoio =
    ajuda || pergunta?.tipo !== 'arpejo' ? 'todas' : (apoios.get(pergunta.cifra) ?? 'todas');
  const marcadas = useMemo(() => {
    if (!pergunta) return [];
    if (respondida) return respostaNoBraco(pergunta);
    if (pergunta.tipo !== 'arpejo') return [];
    const aVista = new Set(pergunta.graus.filter((_, i) => notaAVista(i, passo, apoio)));
    return respostaNoBraco(pergunta).filter((m) => aVista.has(m.grau));
  }, [pergunta, respondida, passo, apoio]);
  const emAndamento = pergunta !== undefined && resultados.length < perguntas.length;
  const terminou = perguntas.length > 0 && resultados.length === perguntas.length;
  const { casaMin, casaMax } = REGIOES[regiao];

  async function comecar() {
    const {
      ponderar,
      revisar: vencidos,
      tentativas,
    } = await carregarRevisao(banco, `braco:${tipo}`);
    const acordes = tipo === 'arpejo' ? fixo?.acordes : undefined;
    const pedidas = acordes && cifrasDosTipos(acordes);
    setRevisar(pedidas ? vencidos.filter((c) => pedidas.has(c)) : vencidos);
    const novas = gerarPerguntas(
      tipo,
      fixo?.quantidade ?? QUANTIDADE,
      Date.now() >>> 0,
      { casaMin, casaMax },
      ponderar,
      acordes,
    );
    setPerguntas(novas);
    setApoios(
      new Map(
        novas.flatMap((p) =>
          p.tipo === 'arpejo' ? [[p.cifra, apoioDoArpejo(tentativas, p.cifra)] as const] : [],
        ),
      ),
    );
    setIndice(0);
    setResultados([]);
    novaPergunta();
  }

  function novaPergunta() {
    setPasso(0);
    setErrosNaPergunta(0);
    setAjuda(false);
    setRespondida(false);
    setFeedback(null);
    caminho.current = [];
    inicio.current = performance.now();
  }

  function avancar() {
    setIndice((i) => i + 1);
    novaPergunta();
  }

  const finalizar = useCallback(
    (p: Pergunta, acerto: boolean, resposta: number | null, via: Via) => {
      const latenciaMs = acerto ? Math.round(performance.now() - inicio.current) : null;
      setResultados((r) => [...r, { acerto, latenciaMs }]);
      setRespondida(true);
      registrarTentativa(banco, {
        exercicio: `braco:${p.tipo}`,
        alvo: descreverAlvo(p),
        resposta: resposta === null ? null : String(resposta),
        acerto,
        latenciaMs,
        data: Date.now(),
        detalhes: {
          via,
          notasNoCaminho: caminho.current,
          regiao: p.regiao,
          ...(p.tipo === 'arpejo' && { apoio }),
          ...(ajuda && { ajuda }),
        },
      }).catch(() => {
        // Sem IndexedDB (modo privado antigo, por exemplo) o treino continua, só não guarda.
      });
      setTimeout(() => proxima.current?.focus(), 0);
    },
    [banco, ajuda, apoio],
  );

  /** Uma nota tocada: clicando é resposta; pelo microfone, erro vira dica (nota do caminho). */
  const responder = useCallback(
    (midi: number, via: Via) => {
      if (!pergunta || respondida) return;
      if (pergunta.tipo === 'arpejo') {
        const a = avaliarArpejo(pergunta, passo, midi);
        if (a.acerto) {
          const texto =
            a.concluido && ajuda
              ? `${a.explicacao} Como você pediu para ver as notas, ele volta na revisão.`
              : a.explicacao;
          setFeedback({ texto, tom: 'certo' });
          if (a.concluido) finalizar(pergunta, errosNaPergunta === 0 && !ajuda, midi, via);
          else setPasso(passo + 1);
        } else {
          if (via === 'clique') setErrosNaPergunta((n) => n + 1);
          else caminho.current.push(midi);
          setFeedback({ texto: a.explicacao, tom: via === 'clique' ? 'errado' : 'dica' });
        }
        return;
      }
      const a =
        pergunta.tipo === 'nota' ? avaliarNota(pergunta, midi) : avaliarIntervalo(pergunta, midi);
      if (a.acerto || via === 'clique') {
        setFeedback({ texto: a.explicacao, tom: a.acerto ? 'certo' : 'errado' });
        finalizar(pergunta, a.acerto, midi, via);
      } else {
        caminho.current.push(midi);
        setFeedback({ texto: a.explicacao, tom: 'dica' });
      }
    },
    [pergunta, respondida, passo, errosNaPergunta, ajuda, finalizar],
  );

  const aoQuadro = useRef<(q: Quadro) => void>(() => {});
  aoQuadro.current = (q: Quadro) => {
    for (const e of estab.current.processar(q)) {
      if (e.tipo === 'nota') responder(e.nota.midi, 'microfone');
    }
    // Arpejo não tem limite: são várias notas para achar, e quem não sabe pode pedir para ver.
    if (
      pergunta &&
      pergunta.tipo !== 'arpejo' &&
      !respondida &&
      q.t - inicio.current > TEMPO_LIMITE_MS
    ) {
      setFeedback({
        texto: 'O tempo acabou. Veja no braço onde estava a resposta.',
        tom: 'errado',
      });
      finalizar(pergunta, false, caminho.current.at(-1) ?? null, 'microfone');
    }
  };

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

  function desligarMicrofone() {
    detector.current?.parar();
    fecharMicrofone();
    detector.current = null;
    setMicrofone('desligado');
  }

  useEffect(() => () => detector.current?.parar(), []);

  // Já aberto (ou abrindo) por outra tela ou etapa: volta a ouvir na hora, sem outro clique.
  const ligarRef = useRef(ligarMicrofone);
  ligarRef.current = ligarMicrofone;
  useEffect(() => {
    const t = setTimeout(() => {
      if (microfoneEmUso() && !detector.current) void ligarRef.current();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const acertos = resultados.filter((r) => r.acerto).length;
  const latencia = mediana(
    resultados.flatMap((r) => (r.latenciaMs === null ? [] : [r.latenciaMs])),
  );

  return (
    <>
      {!fixo && (
        <>
          <h1>Treinar o braço</h1>
          <p>
            O app pede, você toca: na guitarra (com o microfone ligado) ou clicando no braço. Pelo
            microfone, notas tocadas enquanto você procura não contam como erro.
          </p>
        </>
      )}

      {fixo ? (
        !emAndamento &&
        !terminou && (
          <p>
            <button type="button" onClick={() => void comecar()}>
              Começar esta etapa
            </button>
          </p>
        )
      ) : (
        <fieldset className="controles" disabled={emAndamento}>
          <legend>Exercício</legend>
          <label>
            Tipo{' '}
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoExercicio)}>
              {(Object.keys(TIPOS) as TipoExercicio[]).map((t) => (
                <option key={t} value={t}>
                  {TIPOS[t]}
                </option>
              ))}
            </select>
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
          <button type="button" onClick={() => void comecar()}>
            {terminou ? 'Treinar de novo' : 'Começar'}
          </button>
        </fieldset>
      )}

      <p>
        {microfone === 'ligado' ? (
          <button type="button" onClick={desligarMicrofone}>
            Desligar microfone
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void ligarMicrofone()}
            disabled={microfone === 'abrindo'}
          >
            Responder tocando (ligar microfone)
          </button>
        )}{' '}
        {microfone === 'abrindo' && <EsperandoMicrofone />}
        {microfone === 'ligado' && <OuvindoEntrada detector={detector.current} />}
        {microfone === 'erro' && (
          <span role="alert">
            Não deu para abrir o microfone. Você ainda pode responder clicando no braço.
          </span>
        )}
      </p>

      {emAndamento && pergunta && (
        <section aria-labelledby="enunciado">
          <p className="placar-mini">
            Pergunta {indice + 1} de {perguntas.length} · {acertos} acerto{acertos === 1 ? '' : 's'}
          </p>
          {indice === 0 && revisar.length > 0 && (
            <p className="revisao" data-testid="revisao">
              Voltam mais vezes nesta rodada, porque você errou ou pediu ajuda antes:{' '}
              {revisar.map((r) => descreverItemBraco(tipo, r)).join(', ')}.
            </p>
          )}
          <h2 id="enunciado" data-testid="enunciado">
            {pergunta.enunciado}
          </h2>
          {pergunta.tipo === 'arpejo' && (
            <ol className="passos-arpejo" aria-label="Notas do arpejo">
              {pergunta.graus.map((g, i) => (
                <li key={g} aria-current={i === passo && !respondida ? 'step' : undefined}>
                  {respondida || notaAVista(i, passo, apoio) ? `${g} (${pergunta.notas[i]})` : g}
                </li>
              ))}
            </ol>
          )}
          {pergunta.tipo === 'arpejo' && !respondida && (
            <p className="legenda-jam" data-testid="apoio">
              {ajuda
                ? 'As notas estão marcadas no braço. Esta pergunta não conta como acerto, e o acorde volta na revisão.'
                : apoio === 'todas'
                  ? 'As notas estão marcadas no braço pelo grau. Toque na ordem; conforme você acerta este acorde, elas vão sumindo.'
                  : apoio === 'raiz'
                    ? 'Agora só a fundamental (1) está marcada. Ache as outras a partir dela.'
                    : 'Agora é de memória: cada nota aparece no braço quando você acerta.'}{' '}
              Sem limite de tempo.
            </p>
          )}
          {pergunta.tipo === 'arpejo' && !respondida && apoio !== 'todas' && (
            <p>
              <button type="button" onClick={() => setAjuda(true)}>
                Ver as notas no braço
              </button>
            </p>
          )}
        </section>
      )}

      {(emAndamento || terminou) && pergunta && (
        <Braco
          casaMin={pergunta.regiao.casaMin}
          casaMax={pergunta.regiao.casaMax}
          marcadas={marcadas}
          rotulo={pergunta.tipo === 'arpejo' ? 'grau' : pergunta.tipo === 'nota' ? 'nota' : 'grau'}
          destaque={pergunta.tipo === 'intervalo' ? pergunta.origem : null}
          rotuloAcessivel="Braço para responder"
          aoTocarCasa={(_pos, midi) => {
            tocarNota(midi).catch(() => {});
            responder(midi, 'clique');
          }}
        />
      )}

      <p
        aria-live="polite"
        data-testid="feedback"
        className={feedback ? `feedback ${feedback.tom}` : ''}
      >
        {feedback?.texto ?? ''}
      </p>

      {respondida && !terminou && (
        <button type="button" ref={proxima} onClick={avancar}>
          Próxima
        </button>
      )}

      {terminou && (
        <section aria-labelledby="titulo-placar" className="placar">
          <h2 id="titulo-placar">Resultado</h2>
          <p data-testid="placar">
            {acertos} de {perguntas.length} certas
            {latencia !== null &&
              ` · tempo mediano para acertar: ${(latencia / 1000).toFixed(1)} s`}
          </p>
          {aoTerminar ? (
            <button
              type="button"
              ref={proxima}
              onClick={() => aoTerminar({ acertos: acertos, total: perguntas.length })}
            >
              Continuar
            </button>
          ) : (
            <p data-testid="xp-rodada">
              +{acertos * XP_ACERTO + (perguntas.length - acertos) * XP_ERRO} XP.{' '}
              <a href="#/progresso">Ver seu progresso</a>
            </p>
          )}
        </section>
      )}
    </>
  );
}
