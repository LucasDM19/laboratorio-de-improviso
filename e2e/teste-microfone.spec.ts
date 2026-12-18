import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const audioLa2 = path.join(aqui, 'fixtures', 'la2-110hz.wav');

test('página do teste do microfone abre pelo menu', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link', { name: 'Teste do microfone' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Teste do microfone');
  await expect(page.getByRole('button', { name: 'Ligar microfone' })).toBeVisible();
});

test('reconhece um Lá2 vindo de um microfone simulado', async ({ baseURL, browserName }, info) => {
  test.skip(
    browserName !== 'chromium' || info.project.name !== 'chromium',
    'só no Chromium desktop',
  );
  // Um navegador próprio, com microfone falso tocando um arquivo WAV (Lá2 = 110 Hz).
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
    await page.goto(`${baseURL}/#/teste-microfone`);
    await page.getByRole('button', { name: 'Ligar microfone' }).click();
    await expect(page.getByTestId('nota-atual')).toHaveText('Lá (A2)', { timeout: 10_000 });
    await expect(page.getByRole('combobox', { name: 'Entrada' })).toBeVisible();

    // O teste guiado registra a nota a cada novo ataque (o arquivo repete a cada 1 s).
    await page.getByRole('button', { name: 'Começar teste' }).click();
    await expect(page.getByTestId('alvo')).toContainText('Corda');
    await expect(page.getByRole('heading', { name: 'Placar parcial' })).toBeVisible({
      timeout: 10_000,
    });
  } finally {
    await navegador.close();
  }
});
