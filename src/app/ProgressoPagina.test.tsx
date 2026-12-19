import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { abrirBanco, exportar, registrarTentativa } from '../storage';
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

    // Restaurar um backup com uma tentativa nova (de ontem) e uma repetida.
    const backup = await exportar(db);
    const [primeira] = backup.tentativas;
    if (!primeira) throw new Error('backup vazio');
    backup.tentativas.push({ ...primeira, data: agora - 86_400_000, alvo: 'A' });
    const arquivo = new File([JSON.stringify(backup)], 'backup.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText(/Restaurar backup/), { target: { files: [arquivo] } });
    await waitFor(() =>
      expect(screen.getByTestId('aviso-progresso')).toHaveTextContent('1 tentativas restauradas'),
    );
    expect(screen.getByTestId('sequencia')).toHaveTextContent('2');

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
});
