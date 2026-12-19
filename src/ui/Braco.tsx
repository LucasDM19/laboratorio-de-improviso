import { type KeyboardEvent, useRef, useState } from 'react';
import {
  AFINACAO_PADRAO,
  midiNaPosicao,
  nomeDoMidi,
  type PosicaoComGrau,
  type PosicaoNoBraco,
  solfejoDaClasse,
} from '../core';

export type Rotulo = 'nota' | 'grau' | 'nenhum';

interface Props {
  casaMin?: number;
  casaMax?: number;
  /** Casas a marcar (notas de uma escala/acorde), com grau e tônica. */
  marcadas?: readonly PosicaoComGrau[];
  rotulo?: Rotulo;
  /** Uma casa em destaque (alvo de exercício, por exemplo). */
  destaque?: PosicaoNoBraco | null;
  /** Casas com contorno, sem preencher (ex.: notas do próximo acorde na jam). */
  proximas?: readonly PosicaoComGrau[];
  /** Casas de fundo, discretas (ex.: a escala que fica parada no braço no mapa fixo da jam). */
  fundo?: readonly PosicaoComGrau[];
  /** Classes de altura (0–11) das marcadas que também servem no próximo acorde. */
  comuns?: ReadonlySet<number>;
  /** Notas (MIDI) que acabaram de soar: todas as casas com essa altura acendem. */
  tocadas?: readonly number[];
  /** Chamado ao clicar ou apertar Enter/Espaço numa casa. */
  aoTocarCasa?: (pos: PosicaoNoBraco, midi: number) => void;
  /** Nome acessível do braço inteiro. */
  rotuloAcessivel?: string;
}

const MARCAS = new Set([3, 5, 7, 9, 15, 17, 19, 21]);
const MARCAS_DUPLAS = new Set([12, 24]);
const CORDAS = [1, 2, 3, 4, 5, 6];

function descreverClasse(classe: string) {
  return `${solfejoDaClasse(classe)} (${classe})`;
}

/**
 * Braço da guitarra/violão interativo em HTML (uma grade de botões), visto como numa
 * tablatura: 1ª corda (Mi agudo) em cima. Navegável por setas; cada casa tem nome acessível.
 */
export function Braco({
  casaMin = 0,
  casaMax = 12,
  marcadas = [],
  rotulo = 'grau',
  destaque = null,
  proximas = [],
  fundo = [],
  comuns,
  tocadas = [],
  aoTocarCasa,
  rotuloAcessivel = 'Braço do instrumento',
}: Props) {
  const casas = Array.from({ length: casaMax - casaMin + 1 }, (_, i) => casaMin + i);
  const marcadaEm = new Map(marcadas.map((m) => [`${m.corda}:${m.casa}`, m]));
  const proximaEm = new Map(proximas.map((m) => [`${m.corda}:${m.casa}`, m]));
  const fundoEm = new Map(fundo.map((m) => [`${m.corda}:${m.casa}`, m]));
  const soando = new Set(tocadas);
  const [foco, setFoco] = useState<PosicaoNoBraco>({ corda: 1, casa: casaMin });
  const grade = useRef<HTMLFieldSetElement>(null);

  function mover(e: KeyboardEvent, pos: PosicaoNoBraco) {
    const delta: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    const corda = Math.min(6, Math.max(1, pos.corda + d[0]));
    const casa = Math.min(casaMax, Math.max(casaMin, pos.casa + d[1]));
    setFoco({ corda, casa });
    grade.current?.querySelector<HTMLButtonElement>(`[data-pos="${corda}:${casa}"]`)?.focus();
  }

  return (
    <div className="braco-rolagem">
      <fieldset
        ref={grade}
        className="braco"
        style={{ gridTemplateColumns: `2rem repeat(${casas.length}, minmax(2.4rem, 1fr))` }}
      >
        <legend className="sr-only">{rotuloAcessivel}</legend>
        {CORDAS.map((corda) => (
          <div className="braco-linha" key={corda} style={{ display: 'contents' }}>
            <span className="braco-nome-corda" aria-hidden="true">
              {nomeDoMidi(AFINACAO_PADRAO[6 - corda] as number).replace(/\d/, '')}
            </span>
            {casas.map((casa) => {
              const chave = `${corda}:${casa}`;
              const midi = midiNaPosicao({ corda, casa });
              const m = marcadaEm.get(chave);
              const alvo = destaque?.corda === corda && destaque.casa === casa;
              const proxima = m ? undefined : proximaEm.get(chave);
              const deFundo = m || proxima ? undefined : fundoEm.get(chave);
              const comum = m !== undefined && comuns?.has(midi % 12) === true;
              const tocada = soando.has(midi);
              const classe = m?.classe ?? nomeDoMidi(midi).replace(/-?\d+$/, '');
              const descricao = [
                `Corda ${corda}, casa ${casa}`,
                descreverClasse(classe),
                m ? `grau ${m.grau}${m.tonica ? ', tônica' : ''}` : null,
                comum ? 'serve também no próximo acorde' : null,
                deFundo ? 'na escala' : null,
                proxima ? `próximo acorde, grau ${proxima.grau}` : null,
                alvo ? 'alvo' : null,
                tocada ? 'soando' : null,
              ]
                .filter(Boolean)
                .join(', ');
              const texto = m
                ? rotulo === 'nota'
                  ? m.classe
                  : rotulo === 'grau'
                    ? m.grau
                    : ''
                : '';
              return (
                <button
                  key={chave}
                  type="button"
                  data-pos={chave}
                  className={[
                    'braco-casa',
                    casa === 0 ? 'solta' : '',
                    m ? 'marcada' : '',
                    m?.tonica ? 'tonica' : '',
                    alvo ? 'alvo' : '',
                    proxima ? 'proxima' : '',
                    deFundo ? 'fundo' : '',
                    comum ? 'comum' : '',
                    tocada ? 'tocada' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  tabIndex={foco.corda === corda && foco.casa === casa ? 0 : -1}
                  aria-label={descricao}
                  onClick={() => {
                    setFoco({ corda, casa });
                    aoTocarCasa?.({ corda, casa }, midi);
                  }}
                  onKeyDown={(e) => mover(e, { corda, casa })}
                >
                  {(m || alvo || tocada) && <span className="braco-ponto">{texto}</span>}
                  {proxima && !tocada && <span className="braco-anel">{proxima.grau}</span>}
                  {deFundo && !tocada && (
                    <span className="braco-fundo">{rotulo === 'nota' ? deFundo.classe : ''}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        <span aria-hidden="true" />
        {casas.map((casa) => (
          <span key={casa} className="braco-numero" aria-hidden="true">
            {MARCAS_DUPLAS.has(casa) ? '••' : MARCAS.has(casa) ? '•' : ''} {casa}
          </span>
        ))}
      </fieldset>
    </div>
  );
}
