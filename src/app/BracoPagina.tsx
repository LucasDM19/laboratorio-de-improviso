import { useMemo, useState } from 'react';
import { tocarNota } from '../audio/engine/notaAvulsa';
import { secao } from '../content/carregar';
import {
  acorde,
  escala,
  posicoesDoConjunto,
  solfejoDaClasse,
  TIPOS_ACORDE,
  TIPOS_ESCALA,
  type TipoAcorde,
  type TipoEscala,
} from '../core';
import { Braco, type Rotulo } from '../ui/Braco';

const TONICAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export const REGIOES = {
  inteiro: { nome: 'Casas 0 a 12', casaMin: 0, casaMax: 12 },
  aberta: { nome: 'Região aberta (0 a 4)', casaMin: 0, casaMax: 4 },
  v: { nome: 'Posição V (5 a 8)', casaMin: 5, casaMax: 8 },
  vii: { nome: 'Posição VII (7 a 10)', casaMin: 7, casaMax: 10 },
  agudo: { nome: 'Casas 12 a 17', casaMin: 12, casaMax: 17 },
} as const;
type ChaveRegiao = keyof typeof REGIOES;

type Escolha = { familia: 'escala'; tipo: TipoEscala } | { familia: 'acorde'; tipo: TipoAcorde };

/** Qual seção do Open Music Theory explica cada escala ou acorde. */
export function secaoDoLivro(escolha: Escolha): string {
  if (escolha.familia === 'acorde') {
    return ['maior', 'menor', 'diminuto', 'aumentado'].includes(escolha.tipo)
      ? 'triades'
      : 'tetrades';
  }
  switch (escolha.tipo) {
    case 'pentatonica-maior':
    case 'pentatonica-menor':
      return 'harmonia-pentatonica';
    case 'blues':
      return 'melodia-blues';
    case 'maior':
      return 'escalas-maiores';
    case 'menor-natural':
    case 'menor-harmonica':
    case 'menor-melodica':
      return 'escalas-menores';
    default:
      return 'modos';
  }
}

function codificar(e: Escolha) {
  return `${e.familia}:${e.tipo}`;
}
function decodificar(valor: string): Escolha {
  const [familia, tipo] = valor.split(':') as [string, string];
  return familia === 'acorde'
    ? { familia, tipo: tipo as TipoAcorde }
    : { familia: 'escala', tipo: tipo as TipoEscala };
}

export function BracoPagina() {
  const [tonica, setTonica] = useState('A');
  const [escolha, setEscolha] = useState<Escolha>({ familia: 'escala', tipo: 'pentatonica-menor' });
  const [regiao, setRegiao] = useState<ChaveRegiao>('inteiro');
  const [rotulo, setRotulo] = useState<Rotulo>('grau');
  const [ultima, setUltima] = useState<string | null>(null);

  const conjunto = useMemo(
    () =>
      escolha.familia === 'escala' ? escala(tonica, escolha.tipo) : acorde(tonica, escolha.tipo),
    [tonica, escolha],
  );
  const { casaMin, casaMax } = REGIOES[regiao];
  const marcadas = useMemo(
    () => posicoesDoConjunto(conjunto, { casaMin, casaMax }),
    [conjunto, casaMin, casaMax],
  );
  const livro = secao(secaoDoLivro(escolha));

  return (
    <>
      <h1>Explorar o braço</h1>
      <p>
        Escolha uma escala ou um acorde e veja onde as notas caem. Clique numa casa (ou use as setas
        e Enter) para ouvir a nota.
      </p>

      <fieldset className="controles">
        <legend>O que mostrar</legend>
        <label>
          Tônica{' '}
          <select value={tonica} onChange={(e) => setTonica(e.target.value)}>
            {TONICAS.map((t) => (
              <option key={t} value={t}>
                {solfejoDaClasse(t)} ({t})
              </option>
            ))}
          </select>
        </label>
        <label>
          Escala ou acorde{' '}
          <select
            value={codificar(escolha)}
            onChange={(e) => setEscolha(decodificar(e.target.value))}
          >
            <optgroup label="Escalas">
              {(Object.keys(TIPOS_ESCALA) as TipoEscala[]).map((t) => (
                <option key={t} value={`escala:${t}`}>
                  {TIPOS_ESCALA[t].nome}
                </option>
              ))}
            </optgroup>
            <optgroup label="Acordes (arpejos)">
              {(Object.keys(TIPOS_ACORDE) as TipoAcorde[]).map((t) => (
                <option key={t} value={`acorde:${t}`}>
                  {TIPOS_ACORDE[t].nome}
                </option>
              ))}
            </optgroup>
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
        <label>
          Rótulos{' '}
          <select value={rotulo} onChange={(e) => setRotulo(e.target.value as Rotulo)}>
            <option value="grau">Graus</option>
            <option value="nota">Notas</option>
            <option value="nenhum">Nenhum (teste a memória)</option>
          </select>
        </label>
      </fieldset>

      <h2 data-testid="nome-conjunto">{conjunto.nome}</h2>
      <table className="tabela-conjunto">
        <tbody>
          <tr>
            <th scope="row">Notas</th>
            {conjunto.notas.map((n) => (
              <td key={n}>
                {solfejoDaClasse(n)} ({n})
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Graus</th>
            {conjunto.graus.map((g) => (
              <td key={g}>{g}</td>
            ))}
          </tr>
        </tbody>
      </table>

      <Braco
        casaMin={casaMin}
        casaMax={casaMax}
        marcadas={marcadas}
        rotulo={rotulo}
        rotuloAcessivel={`Braço com ${conjunto.nome}`}
        aoTocarCasa={(pos, midi) => {
          const m = marcadas.find((x) => x.corda === pos.corda && x.casa === pos.casa);
          setUltima(
            `Corda ${pos.corda}, casa ${pos.casa}${m ? `: ${solfejoDaClasse(m.classe)}, grau ${m.grau}` : ''}`,
          );
          tocarNota(midi).catch(() => {});
        }}
      />
      <p aria-live="polite" data-testid="ultima-casa">
        {ultima ?? ' '}
      </p>
      <p className="legenda">
        {marcadas.length} posições nesta região. A tônica aparece em destaque.
      </p>
      <p>
        Saiba mais no livro:{' '}
        <a href={livro.url} target="_blank" rel="noopener noreferrer" data-testid="link-livro">
          {livro.titulo}
        </a>{' '}
        (Open Music Theory, CC BY-SA 4.0, em inglês).
      </p>
    </>
  );
}
