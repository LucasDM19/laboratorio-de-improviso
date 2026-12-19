import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { acorde, escala, posicoesDoConjunto } from '../core';
import { Braco } from './Braco';

describe('Braco', () => {
  it('cria um botão por casa, com nome acessível de corda, casa e nota', () => {
    render(<Braco casaMin={0} casaMax={3} />);
    expect(screen.getAllByRole('button')).toHaveLength(6 * 4);
    expect(screen.getByRole('button', { name: 'Corda 6, casa 0, Mi (E)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Corda 2, casa 1, Dó (C)' })).toBeInTheDocument();
  });

  it('marca as notas do conjunto com grau, tônica e rótulo escolhido', () => {
    const marcadas = posicoesDoConjunto(escala('A', 'pentatonica-menor'), {
      casaMin: 5,
      casaMax: 8,
    });
    const { rerender } = render(
      <Braco casaMin={5} casaMax={8} marcadas={marcadas} rotulo="grau" />,
    );
    const tonica = screen.getByRole('button', { name: 'Corda 6, casa 5, Lá (A), grau 1, tônica' });
    expect(tonica).toHaveClass('marcada', 'tonica');
    expect(tonica).toHaveTextContent('1');
    const b3 = screen.getByRole('button', { name: 'Corda 6, casa 8, Dó (C), grau b3' });
    expect(b3).not.toHaveClass('tonica');

    rerender(<Braco casaMin={5} casaMax={8} marcadas={marcadas} rotulo="nota" />);
    expect(b3).toHaveTextContent('C');
    rerender(<Braco casaMin={5} casaMax={8} marcadas={marcadas} rotulo="nenhum" />);
    expect(b3).toHaveTextContent('');
    expect(screen.getByRole('button', { name: 'Corda 6, casa 6, Lá♯ (A#)' })).not.toHaveClass(
      'marcada',
    );
  });

  it('destaca a casa-alvo', () => {
    render(<Braco casaMin={0} casaMax={5} destaque={{ corda: 3, casa: 2 }} />);
    expect(screen.getByRole('button', { name: /^Corda 3, casa 2, .*alvo$/ })).toHaveClass('alvo');
  });

  it('avisa a casa tocada com o MIDI correspondente', () => {
    const aoTocarCasa = vi.fn();
    render(<Braco casaMin={0} casaMax={5} aoTocarCasa={aoTocarCasa} />);
    fireEvent.click(screen.getByRole('button', { name: /^Corda 5, casa 3,/ }));
    expect(aoTocarCasa).toHaveBeenCalledWith({ corda: 5, casa: 3 }, 48);
  });

  it('navega pelas setas com um único ponto de tabulação', () => {
    render(<Braco casaMin={0} casaMax={2} />);
    const focaveis = screen.getAllByRole('button').filter((b) => b.tabIndex === 0);
    expect(focaveis).toHaveLength(1);
    const inicio = focaveis[0] as HTMLElement;
    expect(inicio).toHaveAccessibleName(/^Corda 1, casa 0,/);
    inicio.focus();
    fireEvent.keyDown(inicio, { key: 'ArrowRight' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
    expect(document.activeElement).toHaveAccessibleName(/^Corda 2, casa 1,/);
    expect(document.activeElement).toHaveAttribute('tabindex', '0');
    // Não sai da grade nas bordas.
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    expect(document.activeElement).toHaveAccessibleName(/^Corda 1, casa 0,/);
    // Outras teclas não mexem no foco.
    fireEvent.keyDown(document.activeElement as Element, { key: 'a' });
    expect(document.activeElement).toHaveAccessibleName(/^Corda 1, casa 0,/);
  });

  it('fundo discreto e marca de nota comum ao próximo acorde', () => {
    const marcadas = posicoesDoConjunto(acorde('A', '7'), { casaMin: 5, casaMax: 7 });
    const fundo = posicoesDoConjunto(escala('A', 'pentatonica-menor'), { casaMin: 5, casaMax: 7 });
    const { rerender } = render(
      <Braco casaMin={5} casaMax={7} marcadas={marcadas} fundo={fundo} comuns={new Set([9])} />,
    );
    const la = screen.getByRole('button', { name: /Corda 6, casa 5, Lá/ });
    expect(la).toHaveClass('comum');
    expect(la).toHaveAccessibleName(/serve também no próximo acorde/);
    const re = screen.getByRole('button', { name: /Corda 5, casa 5, Ré \(D\), na escala/ });
    expect(re).toHaveClass('fundo');
    expect(re).toHaveTextContent('');
    rerender(<Braco casaMin={5} casaMax={7} marcadas={marcadas} fundo={fundo} rotulo="nota" />);
    expect(screen.getByRole('button', { name: /Corda 5, casa 5, Ré/ })).toHaveTextContent('D');
    expect(screen.getByRole('button', { name: /Corda 6, casa 5, Lá/ })).not.toHaveClass('comum');
  });
});
