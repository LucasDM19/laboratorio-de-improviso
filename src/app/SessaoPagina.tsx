import { useEffect, useMemo, useState } from 'react';
import { resumirProgresso, type Sequencia, XP_ACERTO, XP_ERRO } from '../progress/pontuacao';
import { type Etapa, planejarSessao } from '../progress/sessao';
import { abrirBanco, listarTentativas } from '../storage';
import { OuvidoPagina } from './OuvidoPagina';
import { TreinoBraco } from './TreinoBraco';

interface Feito {
  acertos: number;
  total: number;
}

/** "Sessão de hoje" (issue #27): aquecimento no braço + ouvido, montados pelo histórico. */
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

  const acertos = feitas.reduce((s, f) => s + f.acertos, 0);
  const total = feitas.reduce((s, f) => s + f.total, 0);
  const xp = acertos * XP_ACERTO + (total - acertos) * XP_ERRO;
  const concluir = (f: Feito) => setFeitas((x) => [...x, f]);

  return (
    <>
      <h1>Sessão de hoje</h1>
      <p>
        Uns 10 minutos: aquecimento no braço e treino de ouvido, escolhidos pelo seu histórico. O
        que você errou antes aparece mais.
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
              {i < feitas.length && ` · ${feitas[i]?.acertos} de ${feitas[i]?.total}`}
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
              fixo={{ tipo: atual.tipo, regiao: atual.regiao, quantidade: atual.quantidade }}
              aoTerminar={concluir}
            />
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
            {acertos} de {total} certas · +{xp} XP
            {sequencia &&
              ` · ${sequencia.dias} ${sequencia.dias === 1 ? 'dia seguido' : 'dias seguidos'}`}
          </p>
          <p>
            <a href="#/progresso">Ver seu progresso</a> ou toque junto com a{' '}
            <a href="#/base">base de blues</a> para fechar o dia.
          </p>
        </section>
      )}
    </>
  );
}
