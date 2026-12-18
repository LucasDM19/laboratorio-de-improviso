import { useEffect, useState } from 'react';
import { intervalBetween } from '../core';
import { TesteMicrofone } from './TesteMicrofone';

type Rota = 'inicio' | 'teste-microfone';

function rotaAtual(): Rota {
  return window.location.hash === '#/teste-microfone' ? 'teste-microfone' : 'inicio';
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
        <a href="#/teste-microfone">Fazer o teste do microfone com a guitarra</a>
      </p>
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
        <a href="#/" aria-current={rota === 'inicio' ? 'page' : undefined}>
          Início
        </a>
        <a href="#/teste-microfone" aria-current={rota === 'teste-microfone' ? 'page' : undefined}>
          Teste do microfone
        </a>
      </nav>
      <main>{rota === 'teste-microfone' ? <TesteMicrofone /> : <Inicio />}</main>
    </>
  );
}
