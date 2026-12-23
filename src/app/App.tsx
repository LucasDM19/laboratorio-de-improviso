import { useEffect, useState } from 'react';
import { adiantarMicrofone } from '../audio/input/entradaPreferida';
import { intervalBetween } from '../core';
import { AvisoNovaVersao } from './AvisoNovaVersao';
import { BasesPagina } from './BasesPagina';
import { BracoPagina } from './BracoPagina';
import { DiagnosticoPagina } from './DiagnosticoPagina';
import { DiarioPagina } from './DiarioPagina';
import { InstalarApp } from './InstalarApp';
import { JamPagina } from './JamPagina';
import { OuvidoPagina } from './OuvidoPagina';
import { ProgressoPagina } from './ProgressoPagina';
import { SessaoPagina } from './SessaoPagina';
import { TesteMicrofone } from './TesteMicrofone';
import { TreinoBraco } from './TreinoBraco';
import { TrilhaPagina } from './TrilhaPagina';

const ROTAS = {
  inicio: { hash: '#/', titulo: 'Início' },
  sessao: { hash: '#/sessao', titulo: 'Sessão de hoje' },
  trilha: { hash: '#/trilha', titulo: 'Trilha' },
  'teste-microfone': { hash: '#/teste-microfone', titulo: 'Teste do microfone' },
  braco: { hash: '#/braco', titulo: 'Explorar o braço' },
  'treino-braco': { hash: '#/treino-braco', titulo: 'Treinar o braço' },
  ouvido: { hash: '#/ouvido', titulo: 'Treinar o ouvido' },
  jam: { hash: '#/jam', titulo: 'Jam' },
  progresso: { hash: '#/progresso', titulo: 'Progresso' },
  diario: { hash: '#/diario', titulo: 'Diário' },
  base: { hash: '#/base', titulo: 'Bases' },
  diagnostico: { hash: '#/diagnostico', titulo: 'Diagnóstico' },
} as const;
/** Páginas que se abrem por link, sem lugar no menu. */
const FORA_DO_MENU: ReadonlySet<string> = new Set(['diagnostico']);
type Rota = keyof typeof ROTAS;

function rotaAtual(): Rota {
  const hash = window.location.hash;
  // #/trilha/<lição> abre uma lição da trilha.
  if (hash.startsWith('#/trilha/')) return 'trilha';
  const achada = (Object.keys(ROTAS) as Rota[]).find((r) => ROTAS[r].hash === hash);
  return achada ?? 'inicio';
}

const licaoDoHash = () => window.location.hash.match(/^#\/trilha\/([a-z0-9-]+)$/)?.[1];

function Inicio() {
  const exemplo = intervalBetween('A', 'C#');
  return (
    <>
      <h1>Laboratório de Improviso</h1>
      <p>
        Em construção. Exemplo do núcleo musical: de Lá para Dó sustenido há uma{' '}
        <strong data-testid="intervalo-exemplo">{exemplo.nomePt}</strong>.
      </p>
      <p>
        <a className="chamada" href="#/sessao">
          Começar a sessão de hoje (15 min)
        </a>
      </p>
      <p>
        Ou siga a <a href="#/trilha">trilha de improviso</a>: lições curtas, em ordem, cada uma com
        uma prática. Primeira vez aqui? O <a href="#/diagnostico">diagnóstico de 10 minutos</a> diz
        em que nível começar.
      </p>
      <InstalarApp />
      <ul>
        <li>
          <a href="#/teste-microfone">Fazer o teste do microfone com a guitarra</a>
        </li>
        <li>
          <a href="#/braco">Explorar escalas e acordes no braço</a>
        </li>
        <li>
          <a href="#/treino-braco">Treinar: achar notas, intervalos e arpejos no braço</a>
        </li>
        <li>
          <a href="#/ouvido">Treinar o ouvido: intervalos e acordes</a>
        </li>
        <li>
          <a href="#/jam">Jam guiada: improvisar mirando nas notas de cada acorde</a>
        </li>
        <li>
          <a href="#/diario">Diário de gravações: ouvir e comparar suas jams</a>
        </li>
        <li>
          <a href="#/progresso">Ver seu progresso: XP, sequência de dias e domínio</a>
        </li>
        <li>
          <a href="#/base">Tocar junto com uma base: blues, rock/pop ou bossa</a>
        </li>
      </ul>
    </>
  );
}

export function App() {
  const [rota, setRota] = useState<Rota>(rotaAtual);
  const [licao, setLicao] = useState(licaoDoHash);
  useEffect(() => void adiantarMicrofone(), []);
  useEffect(() => {
    const aoMudar = () => {
      setRota(rotaAtual());
      setLicao(licaoDoHash());
      window.scrollTo?.(0, 0);
    };
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);

  return (
    <>
      <nav aria-label="Principal">
        {(Object.keys(ROTAS) as Rota[])
          .filter((r) => !FORA_DO_MENU.has(r))
          .map((r) => (
            <a key={r} href={ROTAS[r].hash} aria-current={rota === r ? 'page' : undefined}>
              {ROTAS[r].titulo}
            </a>
          ))}
      </nav>
      <AvisoNovaVersao />
      <main>
        {rota === 'teste-microfone' ? (
          <TesteMicrofone />
        ) : rota === 'sessao' ? (
          <SessaoPagina />
        ) : rota === 'diagnostico' ? (
          <DiagnosticoPagina />
        ) : rota === 'trilha' ? (
          <TrilhaPagina licaoId={licao} />
        ) : rota === 'jam' ? (
          <JamPagina />
        ) : rota === 'diario' ? (
          <DiarioPagina />
        ) : rota === 'progresso' ? (
          <ProgressoPagina />
        ) : rota === 'ouvido' ? (
          <OuvidoPagina />
        ) : rota === 'treino-braco' ? (
          <TreinoBraco />
        ) : rota === 'braco' ? (
          <BracoPagina />
        ) : rota === 'base' ? (
          <BasesPagina />
        ) : (
          <Inicio />
        )}
      </main>
    </>
  );
}
