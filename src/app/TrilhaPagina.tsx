import { useCallback, useEffect, useMemo, useState } from 'react';
import { secao } from '../content/carregar';
import { LICOES, type Licao, type Pratica } from '../content/licoes';
import { missao } from '../content/missoes';
import { EXERCICIO_DIAGNOSTICO, nivelDoDiagnostico } from '../progress/diagnostico';
import { XP_LICAO } from '../progress/pontuacao';
import {
  EXERCICIO_LICAO,
  licaoSeguinte,
  licoesConcluidas,
  niveisDaTrilha,
  praticaPassou,
  proximaLicao,
  type ResultadoDaPratica,
} from '../progress/trilha';
import { abrirBanco, listarTentativas, registrarTentativa, type Tentativa } from '../storage';
import { JamPagina } from './JamPagina';
import { OuvidoPagina } from './OuvidoPagina';
import { TreinoBraco } from './TreinoBraco';

const NOMES_OUVIDO = {
  'intervalo-melodico': 'intervalos melódicos',
  'intervalo-harmonico': 'intervalos harmônicos',
  triades: 'tríades',
  tetrades: 'acordes de sétima',
} as const;

const NOMES_BRACO = { nota: 'achar notas', intervalo: 'intervalos', arpejo: 'arpejos' } as const;

function descreverPratica(p: Pratica): string {
  if (p.tipo === 'jam') return `Missão de jam: ${missao(p.missao).titulo}.`;
  const meta = `meta de ${Math.round(p.meta * 100)}%`;
  if (p.tipo === 'braco') {
    return `Treino do braço (${NOMES_BRACO[p.exercicio]}): ${p.quantidade} perguntas, ${meta}.`;
  }
  return `Treino de ouvido (${NOMES_OUVIDO[p.exercicio]}): ${p.quantidade} perguntas, ${meta}.`;
}

export const hashDaLicao = (id: string) => `#/trilha/${id}`;

/**
 * Trilha de improviso, níveis 1 a 3 (issue #48): lições curtas, cada uma com uma prática que a
 * conclui (treino de braço, de ouvido ou missão de jam). `licaoId` vem do endereço #/trilha/<id>.
 */
export function TrilhaPagina({ licaoId }: { licaoId?: string | undefined }) {
  const banco = useMemo(() => abrirBanco(), []);
  const [tentativas, setTentativas] = useState<Tentativa[] | null>(null);

  const recarregar = useCallback(
    () =>
      Promise.all([
        listarTentativas(banco, { exercicio: EXERCICIO_LICAO }),
        listarTentativas(banco, { exercicio: EXERCICIO_DIAGNOSTICO }),
      ])
        .then((ls) => ls.flat())
        .catch(() => [])
        .then(setTentativas),
    [banco],
  );
  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const atual = LICOES.find((l) => l.id === licaoId);
  if (atual) {
    return (
      <LicaoPagina
        key={atual.id}
        licao={atual}
        concluida={licoesConcluidas(tentativas ?? []).has(atual.id)}
        aoConcluir={async () => {
          await registrarTentativa(banco, {
            exercicio: EXERCICIO_LICAO,
            alvo: atual.id,
            resposta: 'concluída',
            acerto: true,
            latenciaMs: null,
            data: Date.now(),
          }).catch(() => {
            // Sem IndexedDB a lição conta só nesta visita.
          });
          await recarregar();
        }}
      />
    );
  }

  const ts = tentativas ?? [];
  const feitas = licoesConcluidas(ts);
  const proxima = proximaLicao(ts);
  const inicio = nivelDoDiagnostico(ts);
  return (
    <>
      <h1>Trilha de improviso</h1>
      <p>
        Lições curtas, em ordem, do primeiro blues com a pentatônica até tocar "dentro" de cada
        acorde. Cada lição explica uma ideia e termina com uma prática: quando você passa da meta,
        ela fica concluída. Os textos são do app; para se aprofundar, cada lição aponta a seção do{' '}
        <a href="https://viva.pressbooks.pub/openmusictheory/" target="_blank" rel="noreferrer">
          Open Music Theory
        </a>{' '}
        (em inglês).
      </p>
      {tentativas !== null && (
        <p className="legenda-jam" data-testid="diagnostico-trilha">
          {inicio === null ? (
            <>
              Já toca há um tempo? Faça o <a href="#/diagnostico">diagnóstico de 10 minutos</a> para
              começar no nível certo.
            </>
          ) : (
            <>
              Pelo diagnóstico, você começa no nível {inicio}
              {inicio > 1 && '; os níveis abaixo ficam como revisão opcional'}.{' '}
              <a href="#/diagnostico">Refazer o diagnóstico</a>
            </>
          )}
        </p>
      )}
      {tentativas !== null &&
        (proxima ? (
          <p>
            <a className="chamada" href={hashDaLicao(proxima.id)} data-testid="continuar-trilha">
              {feitas.size === 0 ? 'Começar' : 'Continuar'}: {proxima.titulo}
            </a>
          </p>
        ) : (
          <p className="feedback certo">Você concluiu todas as lições dos níveis 1 a 3!</p>
        ))}
      {niveisDaTrilha(ts).map((n) => (
        <section key={n.nivel} aria-labelledby={`nivel-${n.nivel}`} className="nivel-trilha">
          <h2 id={`nivel-${n.nivel}`}>
            Nível {n.nivel}: {n.tema}
          </h2>
          <p className="legenda-jam">
            {n.feitas} de {n.licoes.length} lições concluídas
            {inicio !== null && n.nivel < inicio && ' · opcional (revisão)'}
          </p>
          <progress max={n.licoes.length} value={n.feitas} aria-label={`Nível ${n.nivel}`} />
          <ol className="licoes">
            {n.licoes.map((l) => (
              <li key={l.id} className={feitas.has(l.id) ? 'feita' : undefined}>
                <a href={hashDaLicao(l.id)}>{l.titulo}</a>
                {feitas.has(l.id) && <span className="selo"> ✓ concluída</span>}
                {proxima?.id === l.id && <span className="selo"> · próxima</span>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}

function LicaoPagina({
  licao,
  concluida,
  aoConcluir,
}: {
  licao: Licao;
  concluida: boolean;
  aoConcluir: () => Promise<void>;
}) {
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState<'passou' | 'nao-passou' | null>(null);
  const fonte = secao(licao.fonte);
  const seguinte = licaoSeguinte(licao.id);
  const p = licao.pratica;

  function terminar(r: ResultadoDaPratica) {
    const passou = praticaPassou(p, r);
    setResultado(passou ? 'passou' : 'nao-passou');
    if (passou) void aoConcluir();
  }

  return (
    <>
      <p>
        <a href="#/trilha">← Trilha</a>
      </p>
      <h1>{licao.titulo}</h1>
      <p className="legenda-jam">
        Nível {licao.nivel}
        {concluida && ' · ✓ concluída'}
      </p>
      {licao.texto.map((t) => (
        <p key={t}>{t}</p>
      ))}
      {licao.passos.length > 0 && (
        <>
          <h2>Como praticar</h2>
          <ul>
            {licao.passos.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}
      <p className="legenda-jam">
        Para ler mais (em inglês):{' '}
        <a href={fonte.url} target="_blank" rel="noreferrer">
          {fonte.titulo}, Open Music Theory
        </a>
        .
      </p>

      <section aria-labelledby="titulo-pratica" className="pratica-licao">
        <h2 id="titulo-pratica">Prática</h2>
        <p data-testid="pratica-licao">{descreverPratica(p)}</p>
        {resultado === null ? (
          <div key={tentativa}>
            {p.tipo === 'braco' ? (
              <TreinoBraco
                fixo={{
                  tipo: p.exercicio,
                  regiao: p.regiao,
                  quantidade: p.quantidade,
                  acordes: p.exercicio === 'arpejo' ? licao.acordes : undefined,
                }}
                aoTerminar={terminar}
              />
            ) : p.tipo === 'ouvido' ? (
              <OuvidoPagina
                fixo={{ tipo: p.exercicio, nivel: p.nivel, quantidade: p.quantidade }}
                aoTerminar={terminar}
              />
            ) : (
              <JamPagina fixo={{ missao: p.missao }} aoTerminar={terminar} />
            )}
          </div>
        ) : (
          <div
            data-testid="resultado-licao"
            className={`feedback ${resultado === 'passou' ? 'certo' : 'errado'}`}
          >
            {resultado === 'passou' ? (
              <p>
                Lição concluída! +{XP_LICAO} XP.{' '}
                {seguinte ? (
                  <a href={hashDaLicao(seguinte.id)}>Próxima lição: {seguinte.titulo}</a>
                ) : (
                  <a href="#/trilha">Voltar para a trilha</a>
                )}
              </p>
            ) : (
              <p>Ainda não passou da meta. Releia os passos e tente de novo.</p>
            )}
            <button
              type="button"
              onClick={() => {
                setResultado(null);
                setTentativa((t) => t + 1);
              }}
            >
              {resultado === 'passou' ? 'Praticar de novo' : 'Tentar de novo'}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
