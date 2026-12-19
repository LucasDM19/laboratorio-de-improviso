import { useEffect, useState } from 'react';
import { intervalBetween } from '../core';
import { AvisoNovaVersao } from './AvisoNovaVersao';
import { BasesPagina } from './BasesPagina';
import { BracoPagina } from './BracoPagina';
import { DiarioPagina } from './DiarioPagina';
import { InstalarApp } from './InstalarApp';
import { JamPagina } from './JamPagina';
import { OuvidoPagina } from './OuvidoPagina';
import { ProgressoPagina } from './ProgressoPagina';
import { SessaoPagina } from './SessaoPagina';
import { TesteMicrofone } from './TesteMicrofone';
import { TreinoBraco } from './TreinoBraco';

const ROTAS = {
  inicio: { hash: '#/', titulo: 'Início' },
  sessao: { hash: '#/sessao', titulo: 'Sessão de hoje' },
  'teste-microfone': { hash: '#/teste-microfone', titulo: 'Teste do microfone' },
  braco: { hash: '#/braco', titulo: 'Explorar o braço' },
  'treino-braco': { hash: '#/treino-braco', titulo: 'Treinar o braço' },
  ouvido: { hash: '#/ouvido', titulo: 'Treinar o ouvido' },
  jam: { hash: '#/jam', titulo: 'Jam' },
  progresso: { hash: '#/progresso', titulo: 'Progresso' },
  diario: { hash: '#/diario', titulo: 'Diário' },
  base: { hash: '#/base', titulo: 'Bases' },
} as const;
type Rota = keyof typeof ROTAS;

function rotaAtual(): Rota {
  const achada = (Object.keys(ROTAS) as Rota[]).find((r) => ROTAS[r].hash === window.location.hash);
  return achada ?? 'inicio';
}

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
  useEffect(() => {
    const aoMudar = () => setRota(rotaAtual());
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);

  return (
    <>
      <nav aria-label="Principal">
        {(Object.keys(ROTAS) as Rota[]).map((r) => (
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
