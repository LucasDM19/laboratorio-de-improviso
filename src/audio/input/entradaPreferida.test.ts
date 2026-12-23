import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrirEntradaPreferida,
  adiantarMicrofone,
  desligarEntrada,
  lerEntradaPreferida,
  podeOuvirSozinho,
  salvarEntradaPreferida,
} from './entradaPreferida';

const iniciarDetector = vi.fn();
const listarEntradas = vi.fn();
vi.mock('./detectorAltura', () => ({
  iniciarDetector: (...a: unknown[]) => iniciarDetector(...a),
  listarEntradas: () => listarEntradas(),
}));

const UMC = { id: 'umc', nome: 'UMC202HD' };
const opcoes = () => iniciarDetector.mock.calls.map((c) => c[1]);
const sumiu = () => Object.assign(new Error('sumiu'), { name: 'OverconstrainedError' });

beforeEach(() => {
  localStorage.clear();
  iniciarDetector.mockReset();
  listarEntradas.mockReset();
});

describe('entrada preferida', () => {
  it('sem escolha, abre a padrão; dado estragado vale como sem escolha', async () => {
    localStorage.setItem('entrada-preferida', '{"entrada":3,"canal":"x"');
    expect(lerEntradaPreferida()).toEqual({
      entrada: null,
      canal: 'mistura',
      filtrarZumbido: true,
      ligado: false,
    });
    await abrirEntradaPreferida(() => {});
    expect(opcoes()).toEqual([{ filtrarZumbido: true, canal: 'mistura' }]);
  });

  it('abre a entrada, o canal e o filtro escolhidos', async () => {
    salvarEntradaPreferida({ entrada: UMC });
    salvarEntradaPreferida({ canal: 'direito', filtrarZumbido: false });
    await abrirEntradaPreferida(() => {});
    expect(opcoes()).toEqual([{ idEntrada: 'umc', canal: 'direito', filtrarZumbido: false }]);
  });

  it('se o id mudou, acha a mesma entrada pelo nome e solta a padrão', async () => {
    salvarEntradaPreferida({ entrada: UMC, canal: 'esquerdo' });
    const parar = vi.fn();
    iniciarDetector.mockRejectedValueOnce(sumiu()).mockResolvedValueOnce({ parar });
    listarEntradas.mockResolvedValue([{ id: 'novo', nome: 'UMC202HD' }]);
    await abrirEntradaPreferida(() => {});
    expect(parar).toHaveBeenCalledOnce();
    expect(opcoes().at(-1)).toMatchObject({ idEntrada: 'novo', canal: 'esquerdo' });
  });

  it('se a interface está desligada, fica na padrão com os dois canais', async () => {
    salvarEntradaPreferida({ entrada: UMC, canal: 'direito' });
    const padrao = { parar: vi.fn() };
    iniciarDetector.mockRejectedValueOnce(sumiu()).mockResolvedValueOnce(padrao);
    listarEntradas.mockResolvedValue([{ id: 'pc', nome: 'Microfone do PC' }]);
    expect(await abrirEntradaPreferida(() => {})).toBe(padrao);
    expect(opcoes().at(-1)).toEqual({ canal: 'mistura', filtrarZumbido: true });
    expect(lerEntradaPreferida().entrada).toEqual(UMC);
  });

  it('permissão negada não tenta outra entrada', async () => {
    salvarEntradaPreferida({ entrada: UMC });
    iniciarDetector.mockRejectedValueOnce(
      Object.assign(new Error('não'), { name: 'NotAllowedError' }),
    );
    await expect(abrirEntradaPreferida(() => {})).rejects.toThrow('não');
    expect(iniciarDetector).toHaveBeenCalledOnce();
  });

  describe('abrir sozinho', () => {
    const comPermissao = (state: string) =>
      vi.stubGlobal('navigator', { permissions: { query: async () => ({ state }) } });
    afterEach(() => vi.unstubAllGlobals());

    it('ao carregar o app, abre adiantado e solta, se foi deixado ligado', async () => {
      comPermissao('granted');
      await adiantarMicrofone();
      expect(iniciarDetector).not.toHaveBeenCalled(); // nunca usou o microfone

      const parar = vi.fn();
      iniciarDetector.mockResolvedValue({ parar });
      await abrirEntradaPreferida(() => {});
      await adiantarMicrofone();
      expect(iniciarDetector).toHaveBeenCalledTimes(2);
      expect(parar).toHaveBeenCalledOnce();
    });

    it('nunca faz o navegador perguntar, e "Desligar" vale para a próxima visita', async () => {
      // Como a versão anterior guardava, sem dizer se ficou ligado.
      localStorage.setItem('entrada-preferida', JSON.stringify({ entrada: UMC }));
      comPermissao('prompt');
      expect(await podeOuvirSozinho()).toBe(false);
      comPermissao('granted');
      expect(await podeOuvirSozinho()).toBe(true);
      desligarEntrada();
      expect(await podeOuvirSozinho()).toBe(false);
      expect(lerEntradaPreferida().entrada).toEqual(UMC);
    });
  });
});
