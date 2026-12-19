import { useEffect, useMemo, useState } from 'react';
import {
  abrirBanco,
  apagarGravacao,
  bytesUsados,
  formatarBytes,
  type Gravacao,
  listarGravacoes,
} from '../storage';

function mmss(ms: number) {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const formatoData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });

/** Um player para uma gravação guardada (cria e solta a URL do áudio). */
function Player({ gravacao, rotulo }: { gravacao: Gravacao; rotulo: string }) {
  const url = useMemo(
    () => URL.createObjectURL(new Blob([gravacao.audio], { type: gravacao.tipo })),
    [gravacao],
  );
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // biome-ignore lint/a11y/useMediaCaption: gravação do próprio instrumento, sem fala
  return <audio controls preload="none" src={url} aria-label={rotulo} />;
}

function Descricao({ g }: { g: Gravacao }) {
  return (
    <>
      <strong>{g.titulo}</strong> · {formatoData.format(g.data)} · {mmss(g.duracaoMs)} · {g.notas}{' '}
      {g.notas === 1 ? 'nota' : 'notas'}
      {g.pontuacao !== undefined && ` · missão ${Math.round(g.pontuacao * 100)}%`}
    </>
  );
}

/**
 * Diário de gravações (issue #39): ouvir as jams guardadas, apagar e comparar a primeira com a
 * mais recente, a recompensa mais honesta da prática.
 */
export function DiarioPagina() {
  const banco = useMemo(() => abrirBanco(), []);
  const [gravacoes, setGravacoes] = useState<Gravacao[] | null>(null);
  const [confirmando, setConfirmando] = useState<number | null>(null);
  const [comparar, setComparar] = useState(false);

  useEffect(() => {
    listarGravacoes(banco)
      .catch(() => [])
      .then(setGravacoes);
  }, [banco]);

  async function apagar(id: number) {
    await apagarGravacao(banco, id);
    setConfirmando(null);
    setGravacoes((gs) => gs?.filter((g) => g.id !== id) ?? null);
  }

  if (gravacoes === null) return <h1>Diário de gravações</h1>;
  const maisRecente = gravacoes[0];
  const primeira = gravacoes.at(-1);

  return (
    <>
      <h1>Diário de gravações</h1>
      <p>
        Cada jam com "Gravar no diário" ligado fica guardada aqui, com a base junto, no seu
        aparelho. Ouvir a primeira semana ao lado da sexta é a melhor prova de que você evoluiu.
      </p>
      {gravacoes.length === 0 ? (
        <p data-testid="diario-vazio">
          Nenhuma gravação ainda. Faça uma <a href="#/jam">jam guiada</a> com o microfone ligado.
        </p>
      ) : (
        <>
          <p className="legenda-jam" data-testid="espaco">
            {gravacoes.length} {gravacoes.length === 1 ? 'gravação' : 'gravações'} ·{' '}
            {formatarBytes(bytesUsados(gravacoes))} no aparelho. O backup em JSON da página de
            progresso não inclui o áudio.
          </p>

          {gravacoes.length >= 2 && primeira && maisRecente && (
            <section aria-labelledby="titulo-comparar">
              <h2 id="titulo-comparar">Antes e agora</h2>
              {comparar ? (
                <div className="comparacao" data-testid="comparacao">
                  <div>
                    <p>
                      Primeira: <Descricao g={primeira} />
                    </p>
                    <Player gravacao={primeira} rotulo="Primeira gravação" />
                  </div>
                  <div>
                    <p>
                      Mais recente: <Descricao g={maisRecente} />
                    </p>
                    <Player gravacao={maisRecente} rotulo="Gravação mais recente" />
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => setComparar(true)}>
                  Comparar a primeira com a mais recente
                </button>
              )}
            </section>
          )}

          <section aria-labelledby="titulo-lista">
            <h2 id="titulo-lista">Todas</h2>
            <ul className="diario">
              {gravacoes.map((g) => (
                <li key={g.id}>
                  <p>
                    <Descricao g={g} />
                  </p>
                  <Player gravacao={g} rotulo={`Ouvir: ${g.titulo}`} />{' '}
                  {confirmando === g.id ? (
                    <>
                      <button
                        type="button"
                        className="perigo"
                        onClick={() => g.id !== undefined && void apagar(g.id)}
                      >
                        Apagar de vez
                      </button>{' '}
                      <button type="button" onClick={() => setConfirmando(null)}>
                        Manter
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setConfirmando(g.id ?? null)}>
                      Apagar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
