import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('mostra o título e o exemplo do núcleo musical', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Laboratório de Improviso' })).toBeInTheDocument();
    expect(screen.getByTestId('intervalo-exemplo')).toHaveTextContent('3ª maior');
  });

  it('abre a trilha e uma lição pelo endereço, e acompanha a troca de endereço', () => {
    window.location.hash = '#/trilha';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Trilha de improviso');
    expect(screen.getByRole('link', { name: 'Trilha' })).toHaveAttribute('aria-current', 'page');
    act(() => {
      window.location.hash = '#/trilha/pentatonica-menor';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'A caixinha da pentatônica menor',
    );
    expect(screen.getByRole('link', { name: 'Trilha' })).toHaveAttribute('aria-current', 'page');
  });

  it('abre o diagnóstico pelo endereço, sem lugar no menu', () => {
    window.location.hash = '#/diagnostico';
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Diagnóstico inicial');
    const menu = screen.getByRole('navigation', { name: 'Principal' });
    expect(menu).not.toHaveTextContent('Diagnóstico');
  });

  it('abre a página do teste do microfone pela rota', () => {
    window.location.hash = '#/teste-microfone';
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Teste do microfone' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ligar microfone' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Começar teste' })).toBeDisabled();
  });

  it('abre as bases pela rota e mostra o blues de 12 compassos em Lá', () => {
    window.location.hash = '#/base';
    render(<App />);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Bases para tocar junto' }),
    ).toBeInTheDocument();
    const grade = screen.getByRole('list', { name: 'Progressão de 12 compassos' });
    expect(grade.querySelectorAll('li')).toHaveLength(12);
    expect(grade).toHaveTextContent('A7');
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeInTheDocument();
  });

  it('troca o estilo para bossa: 8 compassos, andamento próprio e sem quick change', () => {
    window.location.hash = '#/base';
    render(<App />);
    fireEvent.change(screen.getByRole('combobox', { name: /Estilo/ }), {
      target: { value: 'bossa' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: /Tom/ }), { target: { value: 'C' } });
    const grade = screen.getByRole('list', { name: 'Progressão de 8 compassos' });
    expect([...grade.querySelectorAll('.grade-cifra')].map((e) => e.textContent)).toEqual([
      'Cmaj7',
      'Cmaj7',
      'Dm7',
      'G7',
      'Em7',
      'A7',
      'Dm7',
      'G7',
    ]);
    expect(screen.getByText('130 bpm')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Shuffle' })).not.toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Quick change' })).not.toBeInTheDocument();
  });
});
