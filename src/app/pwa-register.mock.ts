// Substituto de `virtual:pwa-register/react` nos testes (o módulo real só existe no build).
import { useState } from 'react';
import { vi } from 'vitest';

export const estadoInicial = { novaVersao: false };
export const atualizar = vi.fn(async (_recarregar?: boolean) => {});

export function useRegisterSW(_opcoes?: unknown) {
  const needRefresh = useState(estadoInicial.novaVersao);
  return { needRefresh, updateServiceWorker: atualizar };
}
