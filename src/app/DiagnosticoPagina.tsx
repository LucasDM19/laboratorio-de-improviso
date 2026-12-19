import { useMemo, useState } from 'react';
import { FONTES } from '../content/carregar';
import { missao } from '../content/missoes';
import {
  ETAPAS_DO_DIAGNOSTICO,
  EXERCICIO_DIAGNOSTICO,
  type Posicao,
  posicionar,
} from '../progress/diagnostico';
import { abrirBanco, registrarTentativa } from '../storage';
import { JamPagina } from './JamPagina';
import { OuvidoPagina } from './OuvidoPagina';
import { TreinoBraco } from './TreinoBraco';

const { braco, ouvido, jam } = ETAPAS_DO_DIAGNOSTICO;
const ETAPAS = [
  `Braço: ache ${braco.quantidade} notas na posição V`,
  `Ouvido: reconheça ${ouvido.quantidade} intervalos`,
  `Jam: ${missao(jam.missao).titulo}`,
] as const;

const fracao = (r: { acertos: number; total: number }) => (r.total ? r.acertos / r.total : 0);

/**
 * Diagnóstico inicial (issue #49): braço, ouvido e uma jam curta, uns 10 minutos, para saber em
 * que nível da trilha começar. Pode ser refeito quando quiser.
 */
export function DiagnosticoPagina() {
  const banco = useMemo(() => abrirBanco(), []);
  const [etapa, setEtapa] = useState(0);
  const [notaBraco, setNotaBraco] = useState(0);
  const [notaOuvido, setNotaOuvido] = useState(0);
  const [posicao, setPosicao] = useState<Posicao | null>(null);

  function terminar(passouJam: boolean) {
    const p = posicionar({ braco: notaBraco, ouvido: notaOuvido, jam: passouJam });
    setPosicao(p);
    setEtapa(3);
    registrarTentativa(banco, {
      exercicio: EXERCICIO_DIAGNOSTICO,
      alvo: String(p.nivel),
      resposta: `braço ${Math.round(notaBraco * 100)}%, ouvido ${Math.round(notaOuvido * 100)}%, jam ${passouJam ? 'cumprida' : 'não'}`,
      acerto: true,
      latenciaMs: null,
      data: Date.now(),
    }).catch(() => {
      // Sem IndexedDB o resultado aparece, só não fica guardado.
    });
  }

  const tema = posicao && FONTES.niveis.find((n) => n.nivel === posicao.nivel)?.tema;
  return (
    <>
      <h1>Diagnóstico inicial</h1>
      <p>
        Uns 10 minutos para saber em que nível da trilha começar: achar notas no braço, reconhecer
        intervalos de ouvido e uma jam curta com troca de acordes. Não vale XP nem conta como erro;
        responda com calma, do jeito que você toca hoje.
      </p>
      <ol className="etapas" aria-label="Etapas do diagnóstico">
        {ETAPAS.map((t, i) => (
          <li
            key={t}
            aria-current={i === etapa ? 'step' : undefined}
            className={i < etapa ? 'feita' : undefined}
          >
            {t}
          </li>
        ))}
      </ol>

      {etapa < 3 && (
        <section aria-labelledby="etapa-diagnostico" key={etapa}>
          <h2 id="etapa-diagnostico">
            Etapa {etapa + 1} de 3: {ETAPAS[etapa]}
          </h2>
          {etapa === 0 ? (
            <TreinoBraco
              fixo={braco}
              aoTerminar={(r) => {
                setNotaBraco(fracao(r));
                setEtapa(1);
              }}
            />
          ) : etapa === 1 ? (
            <OuvidoPagina
              fixo={ouvido}
              aoTerminar={(r) => {
                setNotaOuvido(fracao(r));
                setEtapa(2);
              }}
            />
          ) : (
            <JamPagina fixo={{ missao: jam.missao }} aoTerminar={(r) => terminar(r.passou)} />
          )}
        </section>
      )}

      {posicao && (
        <section aria-labelledby="resultado-diagnostico" className="placar">
          <h2 id="resultado-diagnostico">
            Comece no nível {posicao.nivel}: {tema}
          </h2>
          <p data-testid="resultado-diagnostico">{posicao.explicacao}</p>
          <p>
            <a className="chamada" href="#/trilha">
              Ir para a trilha
            </a>
          </p>
          <p className="legenda-jam">
            A "Sessão de hoje" também passa a escolher missões desse nível. Os níveis abaixo
            continuam abertos para revisar.
          </p>
        </section>
      )}
    </>
  );
}
