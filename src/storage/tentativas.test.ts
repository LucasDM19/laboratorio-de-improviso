import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { abrirBanco, type BancoLab, VERSAO_ATUAL } from './banco';
import { salvarGravacao } from './gravacoes';
import {
  exportar,
  FORMATO_BACKUP,
  importar,
  lerBackup,
  listarTentativas,
  type NovaTentativa,
  registrarTentativa,
} from './tentativas';

let db: BancoLab;
let nome: string;
let contador = 0;

function tentativa(parcial: Partial<NovaTentativa> = {}): NovaTentativa {
  return {
    exercicio: 'braco:achar-nota',
    alvo: 'A2',
    resposta: 'A2',
    acerto: true,
    latenciaMs: 900,
    data: 1_000,
    ...parcial,
  };
}

beforeEach(async () => {
  nome = `teste-${++contador}`;
  db = abrirBanco(nome);
  await db.open();
});
afterEach(async () => {
  db.close();
  await Dexie.delete(nome);
});

describe('banco', () => {
  it('abre na versão mais recente das migrações', () => {
    expect(db.verno).toBe(VERSAO_ATUAL);
    expect(db.tables.map((t) => t.name).sort()).toEqual(['gravacoes', 'tentativas']);
  });

  it('mantém os dados ao reabrir', async () => {
    await registrarTentativa(db, tentativa());
    db.close();
    const outro = abrirBanco(nome);
    expect(await outro.tentativas.count()).toBe(1);
    outro.close();
  });
});

describe('registrar e listar', () => {
  it('guarda, gera id e lista em ordem cronológica', async () => {
    const id = await registrarTentativa(db, tentativa({ data: 3_000 }));
    expect(id).toBeGreaterThan(0);
    await registrarTentativa(
      db,
      tentativa({ data: 1_000, acerto: false, resposta: null, latenciaMs: null }),
    );
    const todas = await listarTentativas(db);
    expect(todas.map((t) => t.data)).toEqual([1_000, 3_000]);
    expect(todas[0]).toMatchObject({ resposta: null, acerto: false });
  });

  it('filtra por exercício e por data', async () => {
    await registrarTentativa(db, tentativa({ data: 1_000 }));
    await registrarTentativa(db, tentativa({ data: 5_000 }));
    await registrarTentativa(db, tentativa({ exercicio: 'ouvido:intervalos', data: 6_000 }));
    expect(await listarTentativas(db, { exercicio: 'braco:achar-nota' })).toHaveLength(2);
    expect(
      await listarTentativas(db, { exercicio: 'braco:achar-nota', desde: 2_000 }),
    ).toHaveLength(1);
    expect(await listarTentativas(db, { desde: 2_000 })).toHaveLength(2);
  });

  it('recusa tentativas malformadas', async () => {
    await expect(registrarTentativa(db, tentativa({ exercicio: '' }))).rejects.toThrow();
    await expect(registrarTentativa(db, tentativa({ latenciaMs: -1 }))).rejects.toThrow();
    expect(await db.tentativas.count()).toBe(0);
  });
});

describe('exportar e importar', () => {
  it('faz a ida e volta pelo JSON sem perder nada', async () => {
    await registrarTentativa(db, tentativa({ data: 2_000, detalhes: { cents: 3 } }));
    await registrarTentativa(db, tentativa({ data: 1_000 }));
    const backup = await exportar(db, new Date('2026-12-18T12:00:00Z'));
    expect(backup).toMatchObject({
      formato: FORMATO_BACKUP,
      versao: 2,
      exportadoEm: '2026-12-18T12:00:00.000Z',
    });
    expect(backup.tentativas.map((t) => t.data)).toEqual([1_000, 2_000]);
    expect(backup.tentativas[0]).not.toHaveProperty('id');

    const json = JSON.parse(JSON.stringify(backup));
    expect(await importar(db, json, 'substituir')).toEqual({ tentativas: 2, gravacoes: 0 });
    expect(await exportar(db, new Date('2026-12-18T12:00:00Z'))).toEqual(backup);
  });

  it('ao mesclar, não duplica o que já existe', async () => {
    await registrarTentativa(db, tentativa({ data: 1_000 }));
    const backup = await exportar(db);
    backup.tentativas.push(tentativa({ data: 9_000 }), tentativa({ data: 9_000 }));
    expect(await importar(db, backup)).toEqual({ tentativas: 1, gravacoes: 0 });
    expect(await db.tentativas.count()).toBe(2);
  });

  it('um arquivo inválido não muda nada', async () => {
    await registrarTentativa(db, tentativa());
    await expect(importar(db, { formato: 'outro' }, 'substituir')).rejects.toThrow(
      /Backup inválido/,
    );
    const backup = await exportar(db);
    const ruim = { ...backup, tentativas: [tentativa(), { ...tentativa(), acerto: 'sim' }] };
    await expect(importar(db, ruim, 'substituir')).rejects.toThrow(/Backup inválido/);
    expect(await db.tentativas.count()).toBe(1);
  });

  const gravacao = (titulo: string, data: number) => ({
    data,
    duracaoMs: 1_000,
    titulo,
    estilo: 'blues',
    tom: 'A',
    bpm: 90,
    notas: 3,
    missao: 'espaco-blues-e',
  });

  it('gravações só vão junto quando pedido, e voltam com o mesmo áudio', async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 251);
    await salvarGravacao(db, new Blob([bytes], { type: 'audio/webm' }), gravacao('Jam 1', 5));
    expect(await exportar(db)).not.toHaveProperty('gravacoes');
    const backup = JSON.parse(JSON.stringify(await exportar(db, new Date(), { gravacoes: true })));
    expect(backup.gravacoes).toHaveLength(1);
    expect(backup.gravacoes[0]).not.toHaveProperty('id');

    expect(await importar(db, backup)).toEqual({ tentativas: 0, gravacoes: 0 });
    await db.gravacoes.clear();
    expect(await importar(db, backup)).toEqual({ tentativas: 0, gravacoes: 1 });
    const [volta] = await db.gravacoes.toArray();
    expect(volta).toMatchObject({ titulo: 'Jam 1', tipo: 'audio/webm', missao: 'espaco-blues-e' });
    expect(new Uint8Array(volta?.audio ?? new ArrayBuffer(0))).toEqual(bytes);
  });

  it('substituir só apaga as gravações se o backup trouxer gravações', async () => {
    await registrarTentativa(db, tentativa({ data: 1 }));
    await salvarGravacao(db, new Blob([new Uint8Array([1, 2])]), gravacao('Antiga', 1));
    const semGravacoes = await exportar(db);
    await importar(db, { ...semGravacoes, tentativas: [tentativa({ data: 7 })] }, 'substituir');
    expect(await db.tentativas.count()).toBe(1);
    expect(await db.gravacoes.count()).toBe(1);
    await importar(db, { ...semGravacoes, gravacoes: [] }, 'substituir');
    expect(await db.gravacoes.count()).toBe(0);
  });

  it('lê backup da versão 1 e resume o que ele tem', async () => {
    const v1 = {
      formato: FORMATO_BACKUP,
      versao: 1,
      exportadoEm: '2026-12-18T12:00:00.000Z',
      tentativas: [tentativa({ data: 3_000 }), tentativa({ data: 1_000, alvo: 'B2' })],
    };
    expect(lerBackup(v1).resumo).toEqual({
      tentativas: 2,
      gravacoes: 0,
      primeira: 1_000,
      ultima: 3_000,
      exportadoEm: '2026-12-18T12:00:00.000Z',
    });
    expect(lerBackup({ ...v1, tentativas: [] }).resumo).toMatchObject({
      primeira: null,
      ultima: null,
    });
    expect(await importar(db, v1)).toEqual({ tentativas: 2, gravacoes: 0 });
    expect(() => lerBackup({ ...v1, versao: 9 })).toThrow(/Backup inválido/);
  });
});
