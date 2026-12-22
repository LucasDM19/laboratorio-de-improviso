import { useEffect, useMemo, useState } from 'react';
import {
  resumirProgresso,
  type Sequencia,
  XP_ACERTO,
  XP_ERRO,
  xpDaTentativa,
} from '../progress/pontuacao';
import { type Etapa, planejarSessao } from '../progress/sessao';
import { abrirBanco, listarTentativas } from '../storage';
import { JamPagina } from './JamPagina';
import { OuvidoPagina } from './OuvidoPagina';
import { TreinoBraco } from './TreinoBraco';

interface Feito {
  acertos: number;
  total: number;
  /** XP da etapa, quando não é uma pergunta por acerto (a missão de jam). */
  xp?: number;
  /** Texto da etapa feita na lista, no lugar de "acertos de total". */
  nota?: string;
}

const xpDoFeito = (f: Feito) => f.xp ?? f.acertos * XP_ACERTO + (f.total - f.acertos) * XP_ERRO;

/** "Sessão de hoje" (issues #27 e #38): braço, ouvido e jam, montados pelo histórico. */
export function SessaoPagina() {
  const banco = useMemo(() => abrirBanco(), []);
  const [etapas, setEtapas] = useState<Etapa[] | null>(null);
  const [feitas, setFeitas] = useState<Feito[]>([]);
  const [sequencia, setSequencia] = useState<Sequencia | null>(null);

  useEffect(() => {
    const fuso = new Date().getTimezoneOffset();
    listarTentativas(banco)
      .catch(() => [])
      .then((ts) => setEtapas(planejarSessao(ts, Date.now(), fuso)));
  }, [banco]);

  const atual = etapas?.[feitas.length];
  const terminou = etapas !== null && feitas.length === etapas.length;

  useEffect(() => {
    if (!terminou) return;
    listarTentativas(banco)
      .then((ts) =>
        setSequencia(resumirProgresso(ts, Date.now(), new Date().getTimezoneOffset()).sequencia),
      )
      .catch(() => {});
  }, [terminou, banco]);

  const perguntas = feitas.filter((f) => f.xp === undefined);
  const acertos = perguntas.reduce((s, f) => s + f.acertos, 0);
  const total = perguntas.reduce((s, f) => s + f.total, 0);
  const xp = feitas.reduce((s, f) => s + xpDoFeito(f), 0);
  const missaoFeita = feitas.find((f) => f.xp !== undefined);
  const concluir = (f: Feito) => setFeitas((x) => [...x, f]);
  const concluirJam = ({ passou, pontuacao }: { passou: boolean; pontuacao: number }) =>
    concluir({
      acertos: passou ? 1 : 0,
      total: 1,
      xp: xpDaTentativa({ acerto: passou, exercicio: 'jam:' }),
      nota: `${passou ? 'cumprida' : 'tentada'}, ${Math.round(pontuacao * 100)}%`,
    });

  return (
    <>
      <h1>Sessão de hoje</h1>
      <p>
        Uns 15 minutos: aquecimento no braço, treino de ouvido e uma missão de jam, escolhidos pelo
        seu histórico. O que você errou antes aparece mais.
      </p>
      {etapas && (
        <ol className="etapas" aria-label="Etapas da sessão">
          {etapas.map((e, i) => (
            <li
              key={e.titulo}
              aria-current={i === feitas.length ? 'step' : undefined}
              className={i < feitas.length ? 'feita' : undefined}
            >
              {e.titulo}
              {i < feitas.length &&
                ` · ${feitas[i]?.nota ?? `${feitas[i]?.acertos} de ${feitas[i]?.total}`}`}
            </li>
          ))}
        </ol>
      )}

      {atual && (
        <section aria-labelledby="etapa-atual" key={feitas.length}>
          <h2 id="etapa-atual">
            Etapa {feitas.length + 1}: {atual.titulo}
          </h2>
          {atual.modulo === 'braco' ? (
            <TreinoBraco
              fixo={{
                tipo: atual.tipo,
                regiao: atual.regiao,
                quantidade: atual.quantidade,
                acordes: atual.acordes,
              }}
              aoTerminar={concluir}
            />
          ) : atual.modulo === 'jam' ? (
            <JamPagina fixo={{ missao: atual.missao }} aoTerminar={concluirJam} />
          ) : (
            <OuvidoPagina
              fixo={{ tipo: atual.tipo, nivel: atual.nivel, quantidade: atual.quantidade }}
              aoTerminar={concluir}
            />
          )}
        </section>
      )}

      {terminou && (
        <section aria-labelledby="fim-sessao" className="placar">
          <h2 id="fim-sessao">Sessão concluída!</h2>
          <p data-testid="resumo-sessao">
            {acertos} de {total} certas
            {missaoFeita && ` · missão ${missaoFeita.acertos ? 'cumprida' : 'tentada'}`} · +{xp} XP
            {sequencia &&
              ` · ${sequencia.dias} ${sequencia.dias === 1 ? 'dia seguido' : 'dias seguidos'}`}
          </p>
          <p>
            <a href="#/progresso">Ver seu progresso</a> ou continue numa{' '}
            <a href="#/jam">jam livre</a>.
          </p>
        </section>
      )}
    </>
  );
}
