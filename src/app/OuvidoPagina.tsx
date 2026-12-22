import { useEffect, useMemo, useRef, useState } from 'react';
import { prepararAudio, tocarNotas } from '../audio/engine/piano';
import type { Detector } from '../audio/input/detectorAltura';
import { abrirEntradaPreferida } from '../audio/input/entradaPreferida';
import { Estabilizador, type Quadro } from '../audio/input/estabilizador';
import { fecharMicrofone, microfoneEmUso } from '../audio/input/microfone';
import { nomeDoMidi, solfejoDaClasse } from '../core';
import {
  avaliarOuvido,
  ehAcorde,
  gerarPerguntasOuvido,
  type NivelOuvido,
  nomeDaResposta,
  notaDePartida,
  notasDaPergunta,
  type PerguntaOuvido,
  respostaPorNotaTocada,
  type TipoOuvido,
} from '../exercises/ouvido';
import { XP_ACERTO, XP_ERRO } from '../progress/pontuacao';
import { abrirBanco, registrarTentativa } from '../storage';
import { EsperandoMicrofone } from '../ui/EsperandoMicrofone';
import { OuvindoEntrada } from '../ui/OuvindoEntrada';
import { useMontado } from '../ui/useMontado';
import { carregarRevisao } from './revisao';

const QUANTIDADE = 10;
const TEMPO_LIMITE_MS = 30_000;

const TIPOS: Record<TipoOuvido, string> = {
  'intervalo-melodico': 'Intervalos melódicos (uma nota depois da outra)',
  'intervalo-harmonico': 'Intervalos harmônicos (as duas juntas)',
  triades: 'Tríades: maior, menor, diminuta, aumentada',
  tetrades: 'Tétrades: 7, maj7, m7, m7(b5)',
};
const NIVEIS: Record<NivelOuvido, string> = {
  1: 'Nível 1: 3ªs, 5ª e oitava',
  2: 'Nível 2: + 4ª e 6ªs',
  3: 'Nível 3: todos',
};

function tocar(p: PerguntaOuvido, arpejado = false) {
  const notas = notasDaPergunta(p);
  const modo =
    p.tipo === 'intervalo-melodico' ? 'separado' : arpejado ? 'arpejo' : ('junto' as const);
  tocarNotas(notas, modo).catch(() => {});
}

function solfejoDoMidi(midi: number) {
  return solfejoDaClasse(nomeDoMidi(midi).replace(/-?\d+$/, ''));
}

export interface PropsOuvidoPagina {
  /** Na "Sessão de hoje": exercício já escolhido, sem os controles. */
  fixo?: { tipo: TipoOuvido; nivel: NivelOuvido; quantidade: number };
  aoTerminar?: (resultado: { acertos: number; total: number }) => void;
}

export function OuvidoPagina({ fixo, aoTerminar }: PropsOuvidoPagina = {}) {
  const [tipo, setTipo] = useState<TipoOuvido>(fixo?.tipo ?? 'intervalo-melodico');
  const [nivel, setNivel] = useState<NivelOuvido>(fixo?.nivel ?? 1);
  const [perguntas, setPerguntas] = useState<PerguntaOuvido[]>([]);
  const [indice, setIndice] = useState(0);
  const [resposta, setResposta] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    texto: string;
    tom: 'certo' | 'errado' | 'dica';
  } | null>(null);
  const [acertos, setAcertos] = useState<boolean[]>([]);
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
  const terminou = perguntas.length > 0 && acertos.length === perguntas.length;
  const emAndamento = pergunta !== undefined && !terminou;
  const intervalos = pergunta !== undefined && !ehAcorde(pergunta);

  function iniciarPergunta(p: PerguntaOuvido | undefined) {
    setResposta(null);
    setFeedback(null);
    caminho.current = [];
    inicio.current = performance.now();
    if (p) tocar(p);
  }

  async function comecar() {
    prepararAudio();
    const { ponderar, revisar: vencidos } = await carregarRevisao(banco, `ouvido:${tipo}`);
    setRevisar(vencidos);
    const novas = gerarPerguntasOuvido(
      tipo,
      fixo?.quantidade ?? QUANTIDADE,
      Date.now() >>> 0,
      nivel,
      ponderar,
    );
    setPerguntas(novas);
    setIndice(0);
    setAcertos([]);
    iniciarPergunta(novas[0]);
  }

  function avancar() {
    const i = indice + 1;
    setIndice(i);
    iniciarPergunta(perguntas[i]);
  }

  function responder(escolha: string, via: 'clique' | 'microfone') {
    if (!pergunta || resposta !== null) return;
    const a = avaliarOuvido(pergunta, escolha);
    if (!a.acerto && via === 'microfone') {
      setFeedback({ texto: `Ainda não. ${a.explicacao}`, tom: 'dica' });
      return;
    }
    setResposta(escolha);
    setFeedback({ texto: a.explicacao, tom: a.acerto ? 'certo' : 'errado' });
    setAcertos((r) => [...r, a.acerto]);
    registrarTentativa(banco, {
      exercicio: `ouvido:${pergunta.tipo}`,
      alvo: pergunta.resposta,
      resposta: escolha,
      acerto: a.acerto,
      latenciaMs: a.acerto ? Math.round(performance.now() - inicio.current) : null,
      data: Date.now(),
      detalhes: { via, notasNoCaminho: caminho.current, opcoes: pergunta.opcoes },
    }).catch(() => {});
    setTimeout(() => proxima.current?.focus(), 0);
  }

  const aoQuadro = useRef<(q: Quadro) => void>(() => {});
  aoQuadro.current = (q: Quadro) => {
    if (!pergunta || resposta !== null || ehAcorde(pergunta)) return;
    for (const e of estab.current.processar(q)) {
      if (e.tipo !== 'nota') continue;
      const escolha = respostaPorNotaTocada(pergunta, e.nota.midi);
      if (escolha === null) {
        caminho.current.push(e.nota.midi);
        setFeedback({
          texto: `Você tocou ${solfejoDoMidi(e.nota.midi)}, que não forma nenhum dos intervalos das opções com ${notaDePartida(pergunta)}.`,
          tom: 'dica',
        });
      } else {
        responder(escolha, 'microfone');
      }
    }
    if (q.t - inicio.current > TEMPO_LIMITE_MS) {
      setResposta('');
      setFeedback({
        texto: `O tempo acabou. Era ${nomeDaResposta(pergunta, pergunta.resposta)}.`,
        tom: 'errado',
      });
      setAcertos((r) => [...r, false]);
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

  const total = acertos.filter(Boolean).length;

  return (
    <>
      {!fixo && (
        <>
          <h1>Treinar o ouvido</h1>
          <p>
            Ouça e diga o que é. Nos intervalos, você também pode responder tocando a nota de cima
            na guitarra, com o microfone ligado: é o que mais ajuda a improvisar de ouvido.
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
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoOuvido)}>
              {(Object.keys(TIPOS) as TipoOuvido[]).map((t) => (
                <option key={t} value={t}>
                  {TIPOS[t]}
                </option>
              ))}
            </select>
          </label>
          {(tipo === 'intervalo-melodico' || tipo === 'intervalo-harmonico') && (
            <label>
              Nível{' '}
              <select
                value={nivel}
                onChange={(e) => setNivel(Number(e.target.value) as NivelOuvido)}
              >
                {([1, 2, 3] as NivelOuvido[]).map((n) => (
                  <option key={n} value={n}>
                    {NIVEIS[n]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="button" onClick={() => void comecar()}>
            {terminou ? 'Treinar de novo' : 'Começar'}
          </button>
        </fieldset>
      )}

      {emAndamento && pergunta && (
        <section aria-labelledby="pergunta-ouvido">
          <p className="placar-mini">
            Pergunta {indice + 1} de {perguntas.length} · {total} acerto{total === 1 ? '' : 's'}
          </p>
          {indice === 0 && revisar.length > 0 && (
            <p className="revisao" data-testid="revisao">
              Voltam mais vezes nesta rodada, porque você errou antes:{' '}
              {revisar.map((r) => nomeDaResposta(pergunta, r)).join(', ')}.
            </p>
          )}
          <h2 id="pergunta-ouvido">
            {intervalos ? 'Que intervalo é este?' : 'Que acorde é este?'}
          </h2>
          <p>
            <button type="button" onClick={() => tocar(pergunta)}>
              Ouvir de novo
            </button>{' '}
            {!intervalos && (
              <button type="button" onClick={() => tocar(pergunta, true)}>
                Ouvir arpejado
              </button>
            )}
          </p>
          <fieldset className="opcoes">
            <legend className="sr-only">Respostas</legend>
            {pergunta.opcoes.map((o) => (
              <button
                key={o}
                type="button"
                className={
                  resposta === null
                    ? ''
                    : o === pergunta.resposta
                      ? 'certa'
                      : o === resposta
                        ? 'errada'
                        : ''
                }
                aria-pressed={resposta === o}
                disabled={resposta !== null}
                onClick={() => responder(o, 'clique')}
              >
                {nomeDaResposta(pergunta, o)}
              </button>
            ))}
          </fieldset>
          {intervalos && (
            <p>
              {microfone === 'ligado' ? (
                <>
                  A nota de baixo é <strong>{notaDePartida(pergunta)}</strong>: toque a de cima.{' '}
                  <button type="button" onClick={desligarMicrofone}>
                    Desligar microfone
                  </button>
                </>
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
                <span role="alert">Não deu para abrir o microfone. Responda clicando.</span>
              )}
            </p>
          )}
        </section>
      )}

      <p
        aria-live="polite"
        data-testid="feedback"
        className={feedback ? `feedback ${feedback.tom}` : ''}
      >
        {feedback?.texto ?? ''}
      </p>

      {emAndamento && resposta !== null && (
        <button type="button" ref={proxima} onClick={avancar}>
          Próxima
        </button>
      )}

      {terminou && (
        <section aria-labelledby="titulo-placar-ouvido" className="placar">
          <h2 id="titulo-placar-ouvido">Resultado</h2>
          <p data-testid="placar">
            {total} de {perguntas.length} certas
          </p>
          {aoTerminar ? (
            <button
              type="button"
              ref={proxima}
              onClick={() => aoTerminar({ acertos: total, total: perguntas.length })}
            >
              Continuar
            </button>
          ) : (
            <p data-testid="xp-rodada">
              +{total * XP_ACERTO + (perguntas.length - total) * XP_ERRO} XP.{' '}
              <a href="#/progresso">Ver seu progresso</a>
            </p>
          )}
        </section>
      )}
    </>
  );
}
