import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirBanco, type BancoLab } from './banco';
import {
  apagarGravacao,
  bytesUsados,
  formatarBytes,
  listarGravacoes,
  type NovaGravacao,
  pedirArmazenamentoPersistente,
  salvarGravacao,
} from './gravacoes';

let db: BancoLab;
let nome: string;
let contador = 0;

const info = (parcial: Partial<NovaGravacao> = {}): NovaGravacao => ({
  data: 1_000,
  duracaoMs: 60_000,
  titulo: 'Jam livre',
  estilo: 'blues',
  tom: 'A',
  bpm: 90,
  notas: 12,
  ...parcial,
});

/** Blob mínimo com arrayBuffer() (o do jsdom não tem). */
const audio = (bytes: number, type = 'audio/webm') =>
  ({ type, arrayBuffer: async () => new ArrayBuffer(bytes) }) as unknown as Blob;

beforeEach(() => {
  nome = `teste-gravacoes-${contador++}`;
  db = abrirBanco(nome);
});
afterEach(async () => {
  db.close();
  await Dexie.delete(nome);
});

describe('gravações', () => {
  it('guarda, lista da mais recente para a mais antiga e apaga', async () => {
    await salvarGravacao(db, audio(100), info({ data: 1_000 }));
    const id = await salvarGravacao(
      db,
      audio(300, 'audio/mp4'),
      info({ data: 5_000, missao: 'espaco-blues-e', pontuacao: 0.8 }),
    );
    const lista = await listarGravacoes(db);
    expect(lista.map((g) => g.data)).toEqual([5_000, 1_000]);
    expect(lista[0]).toMatchObject({ tipo: 'audio/mp4', missao: 'espaco-blues-e', pontuacao: 0.8 });
    expect(lista[0]?.audio.byteLength).toBe(300);
    expect(bytesUsados(lista)).toBe(400);

    await apagarGravacao(db, id);
    expect((await listarGravacoes(db)).map((g) => g.data)).toEqual([1_000]);
  });

  it('usa audio/webm quando o navegador não informa o tipo', async () => {
    await salvarGravacao(db, audio(10, ''), info());
    expect((await listarGravacoes(db))[0]?.tipo).toBe('audio/webm');
  });

  it('a migração para a versão 2 mantém as tentativas da versão 1', async () => {
    const antigo = `teste-migracao-${contador++}`;
    const v1 = new Dexie(antigo);
    v1.version(1).stores({ tentativas: '++id, exercicio, data, [exercicio+data]' });
    await v1.table('tentativas').add({ exercicio: 'braco:nota', alvo: 'A', data: 1 });
    v1.close();
    const novo = abrirBanco(antigo);
    expect(await novo.tentativas.count()).toBe(1);
    expect(await novo.gravacoes.count()).toBe(0);
    novo.close();
    await Dexie.delete(antigo);
  });
});

describe('formatarBytes', () => {
  it('KB abaixo de 1 MB, MB com uma casa', () => {
    expect(formatarBytes(100)).toBe('1 KB');
    expect(formatarBytes(850 * 1024)).toBe('850 KB');
    expect(formatarBytes(3.24 * 1024 * 1024)).toBe('3,2 MB');
  });
});

describe('pedirArmazenamentoPersistente', () => {
  it('pede ao navegador e aguenta quando não há suporte ou dá erro', async () => {
    const original = navigator.storage;
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { persist: vi.fn(async () => true) },
    });
    expect(await pedirArmazenamentoPersistente()).toBe(true);
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: {
        persist: vi.fn(async () => {
          throw new Error('não');
        }),
      },
    });
    expect(await pedirArmazenamentoPersistente()).toBe(false);
    Object.defineProperty(navigator, 'storage', { configurable: true, value: undefined });
    expect(await pedirArmazenamentoPersistente()).toBe(false);
    Object.defineProperty(navigator, 'storage', { configurable: true, value: original });
  });
});
