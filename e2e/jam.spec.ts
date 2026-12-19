import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const audioLa2 = path.join(aqui, 'fixtures', 'la2-110hz.wav');

test('jam: mostra os alvos do acorde e do próximo antes de começar', async ({ page }) => {
  await page.goto('/#/jam');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Jam guiada');
  await expect(page.getByTestId('acordes-jam')).toContainText('Agora A7');
  await expect(page.locator('.braco-casa.marcada').first()).toBeVisible();
  await page.getByRole('combobox', { name: /Estilo/ }).selectOption('rock');
  await expect(page.getByTestId('acordes-jam')).toContainText('Depois E');
  await expect(page.locator('.braco-anel').first()).toBeVisible();
});

test('jam: treino de troca de acordes com escala parada e missão lenta', async ({ page }) => {
  await page.goto('/#/jam');
  await expect(page.locator('.braco-casa.fundo').first()).toBeVisible();
  await page.getByRole('combobox', { name: /Mapa/ }).selectOption('acorde');
  await expect(page.locator('.braco-casa.fundo')).toHaveCount(0);
  await page.getByRole('combobox', { name: /Missão/ }).selectOption('nota-comum-a7-d7');
  await expect(page.getByRole('combobox', { name: /Progressão/ })).toHaveValue('dois-acordes');
  await expect(page.getByTestId('andamento-missao')).toContainText('Andamento de hoje: 60 bpm');
});

test('jam: a base toca, o app ouve o Lá do microfone simulado e resume', async ({
  baseURL,
  browserName,
}, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  const navegador = await chromium.launch({
    ...(info.project.use.channel ? { channel: info.project.use.channel } : {}),
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${audioLa2}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  try {
    const page = await navegador.newPage();
    await page.goto(`${baseURL}/#/jam`);
    await page.getByRole('slider', { name: /Andamento/ }).fill('180');
    await page.getByRole('button', { name: 'Começar jam' }).click();
    await expect(page.getByTestId('acordes-jam')).toContainText(/Compasso \d+ de 12/, {
      timeout: 10_000,
    });
    // No compasso antes da troca para o D7, a contagem aparece (issue #47).
    await expect(page.getByTestId('contagem-troca')).toContainText(/D7 em [1-4]/, {
      timeout: 15_000,
    });
    // Lá sobre o blues em Lá: fundamental do A7, 5ª do D7 ou 9ª do E7.
    await expect(page.getByTestId('ultima-nota')).toHaveText(/Você tocou A2/, {
      timeout: 10_000,
    });
    await expect(page.getByTestId('gravacao')).toContainText('Gravando');
    await page.getByRole('button', { name: 'Parar' }).click();
    await expect(page.getByTestId('resumo-jam')).toContainText('notas tocadas');
    await expect(page.getByTestId('gravacao')).toContainText('Gravação salva no diário');

    // A gravação aparece no diário, com áudio de verdade para ouvir.
    await page.getByTestId('gravacao').getByRole('link', { name: 'diário' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diário de gravações');
    const item = page.getByRole('listitem').filter({ hasText: 'Jam livre · Blues em A' });
    await expect(item).toHaveCount(1);
    const duracao = await item
      .locator('audio')
      .evaluate(
        "(a) => new Promise((ok) => { a.preload = 'metadata'; a.onloadedmetadata = () => ok(a.duration); a.onerror = () => ok(-1); a.load(); })",
      );
    expect(duracao).not.toBe(-1);

    // A base vai junto na gravação (issue #45): o Lá simulado é uma senoide pura de 110 Hz, então
    // energia de agudos (pratos, caixa) só pode vir da base.
    const agudos = await page.evaluate(`new Promise((ok) => {
      const req = indexedDB.open('laboratorio-de-improviso');
      req.onsuccess = () => {
        const todas = req.result.transaction('gravacoes').objectStore('gravacoes').getAll();
        todas.onsuccess = async () => {
          const g = todas.result.at(-1);
          const ctx = new OfflineAudioContext(1, 48000, 48000);
          const d = (await ctx.decodeAudioData(g.audio.slice(0))).getChannelData(0);
          let alta = 0, total = 0;
          for (let i = 2; i < d.length; i++) {
            const hp = d[i] - 2 * d[i - 1] + d[i - 2];
            alta += hp * hp;
            total += d[i] * d[i];
          }
          ok(alta / total);
        };
      };
    })`);
    // Só a guitarra dá ~1e-5; com a base, ~5e-3.
    expect(agudos).toBeGreaterThan(1e-3);
  } finally {
    await navegador.close();
  }
});

test('jam: missão com microfone simulado termina com pontuação explicada', async ({
  baseURL,
  browserName,
}, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  const navegador = await chromium.launch({
    ...(info.project.use.channel ? { channel: info.project.use.channel } : {}),
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${audioLa2}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  try {
    const page = await navegador.newPage();
    await page.goto(`${baseURL}/#/jam`);
    await page.getByRole('combobox', { name: /Missão/ }).selectOption('pentatonica-menor-blues-a');
    await expect(page.getByTestId('missao')).toContainText('Só a pentatônica menor');
    await page.getByRole('slider', { name: /Andamento/ }).fill('180');
    await page.getByRole('button', { name: 'Começar jam' }).click();
    await expect(page.getByTestId('ultima-nota')).toHaveText(/Você tocou A2/, {
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'Parar' }).click();
    // O Lá está na pentatônica menor de Lá: tudo dentro da escala.
    await expect(page.getByTestId('resultado-missao')).toContainText('Missão cumprida! · 100%');
    await expect(page.getByTestId('xp-missao')).toHaveText('+40 XP');
  } finally {
    await navegador.close();
  }
});
