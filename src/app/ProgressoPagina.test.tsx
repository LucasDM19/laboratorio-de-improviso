import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirBanco, exportar, importar, registrarTentativa, salvarGravacao } from '../storage';
import { ProgressoPagina } from './ProgressoPagina';

describe('ProgressoPagina', () => {
  it('mostra sequência, XP e habilidades; restaura e baixa backup', async () => {
    const db = abrirBanco();
    const agora = Date.now();
    await registrarTentativa(db, {
      exercicio: 'braco:nota',
      alvo: 'G',
      resposta: '55',
      acerto: true,
      latenciaMs: 900,
      data: agora,
    });
    render(<ProgressoPagina />);
    expect(await screen.findByTestId('sequencia')).toHaveTextContent('1');
    expect(screen.getByTestId('xp-total')).toHaveTextContent('10');
    expect(screen.getByText('Você já praticou hoje.')).toBeInTheDocument();
    expect(screen.getByTestId('habilidade-braco')).toHaveTextContent('nível 1');
    expect(screen.getByTestId('habilidade-braco')).toHaveTextContent('10 de 100 XP para o nível 2');
    expect(screen.getByTestId('habilidade-ritmo')).toHaveTextContent('nível 1');
    expect(screen.getByTestId('relatorio-validacao')).toHaveTextContent(
      'Dias com prática: 1 de 21',
    );
    const escrever = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: escrever },
      configurable: true,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copiar relatório' }));
    expect(await screen.findByText('Copiado.')).toBeInTheDocument();
    expect(escrever).toHaveBeenCalledWith(expect.stringContaining('Laboratório de Improviso'));

    // Restaurar um backup com uma tentativa nova (de ontem) e uma repetida.
    const backup = await exportar(db);
    const [primeira] = backup.tentativas;
    if (!primeira) throw new Error('backup vazio');
    backup.tentativas.push({ ...primeira, data: agora - 86_400_000, alvo: 'A' });
    const arquivo = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText(/Restaurar backup/), { target: { files: [arquivo] } });
    // Antes de gravar, mostra o que o arquivo tem.
    expect(await screen.findByTestId('restaurar')).toHaveTextContent('O arquivo tem 2 tentativas');
    fireEvent.click(screen.getByRole('button', { name: 'Juntar com o que já tem aqui' }));
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent('1 tentativas restauradas'),
    );
    expect(screen.queryByTestId('restaurar')).not.toBeInTheDocument();
    expect(screen.getByTestId('sequencia')).toHaveTextContent('2');

    // Substituir pede confirmação; "Voltar" e "Cancelar" não mudam nada.
    const so = { ...backup, tentativas: [{ ...primeira, data: agora - 3 * 86_400_000 }] };
    const arquivo2 = new File([JSON.stringify(so)], 'so.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText(/Restaurar backup/), { target: { files: [arquivo2] } });
    await screen.findByTestId('restaurar');
    fireEvent.click(screen.getByRole('button', { name: 'Substituir tudo' }));
    expect(screen.getByText(/Tem certeza\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByTestId('restaurar')).not.toBeInTheDocument();
    expect(screen.getByTestId('sequencia')).toHaveTextContent('2');
    fireEvent.change(screen.getByLabelText(/Restaurar backup/), { target: { files: [arquivo2] } });
    await screen.findByTestId('restaurar');
    fireEvent.click(screen.getByRole('button', { name: 'Substituir tudo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sim, substituir tudo' }));
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent(
        '1 tentativas no lugar do histórico anterior',
      ),
    );
    expect(screen.getByTestId('sequencia')).toHaveTextContent('0');
    await importar(db, backup, 'substituir');

    // Arquivo inválido explica o erro.
    const ruim = new File(['{"formato":"outro"}'], 'ruim.json');
    fireEvent.change(screen.getByLabelText(/Restaurar backup/), { target: { files: [ruim] } });
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent('Não deu para restaurar'),
    );

    // Baixar.
    const criar = vi.fn(() => 'blob:x');
    const revogar = vi.fn();
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: revogar });
    const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Baixar backup (JSON)' }));
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent('Backup com 2 tentativas'),
    );
    expect(clique).toHaveBeenCalled();
    expect(revogar).toHaveBeenCalledWith('blob:x');
    db.close();
  });

  it('com gravações no diário, oferece incluí-las no backup', async () => {
    const db = abrirBanco();
    await salvarGravacao(db, new Blob([new Uint8Array(2048)], { type: 'audio/webm' }), {
      data: 1,
      duracaoMs: 1000,
      titulo: 'Jam',
      estilo: 'blues',
      tom: 'A',
      bpm: 90,
      notas: 0,
    });
    render(<ProgressoPagina />);
    const incluir = await screen.findByRole('checkbox', { name: /Incluir as gravações do diário/ });
    fireEvent.click(incluir);
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:y'), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Baixar backup (JSON)' }));
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent('e 1 gravação baixado'),
    );

    // O mesmo backup de novo: nada novo.
    const backup = await exportar(db, new Date(), { gravacoes: true });
    const arquivo = new File([JSON.stringify(backup)], 'b.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText(/Restaurar backup/), { target: { files: [arquivo] } });
    expect(await screen.findByTestId('restaurar')).toHaveTextContent('e 1 gravação.');
    fireEvent.click(screen.getByRole('button', { name: 'Juntar com o que já tem aqui' }));
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent('Nada novo nesse backup'),
    );
    db.close();
  });
});
