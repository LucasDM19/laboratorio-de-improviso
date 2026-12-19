import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const audioLa2 = path.join(aqui, 'fixtures', 'la2-110hz.wav');

test('treino de ouvido: toca o piano, responde clicando e explica', async ({ page }) => {
  const amostras: boolean[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/amostras/piano-')) amostras.push(r.ok());
  });
  await page.goto('/#/ouvido');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Treinar o ouvido');
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByRole('heading', { name: 'Que intervalo é este?' })).toBeVisible();
  const opcoes = page.getByRole('group', { name: 'Respostas' }).getByRole('button');
  await expect(opcoes).toHaveCount(4);
  await opcoes.first().click();
  await expect(page.getByTestId('feedback')).toHaveText(/^(Isso|Você respondeu)/);
  await expect(page.getByRole('button', { name: 'Próxima' })).toBeFocused();
  await expect.poll(() => amostras.length).toBeGreaterThanOrEqual(9);
  expect(amostras.every(Boolean)).toBe(true);
});

test('treino de ouvido: responde tocando no microfone simulado', async ({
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
    await page.goto(`${baseURL}/#/ouvido`);
    await page.getByRole('button', { name: 'Começar' }).click();
    await page.getByRole('button', { name: /ligar microfone/ }).click();
    await expect(page.getByText(/A nota de baixo é/)).toBeVisible();
    // O Lá tocado vira resposta (certa ou dica de "ainda não") ou dica de nota fora das opções.
    await expect(page.getByTestId('feedback')).toHaveText(/Isso|Ainda não|Você tocou Lá/, {
      timeout: 10_000,
    });
  } finally {
    await navegador.close();
  }
});
