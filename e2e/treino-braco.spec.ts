import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const audioLa2 = path.join(aqui, 'fixtures', 'la2-110hz.wav');

test('treino do braço: responde clicando e recebe explicação', async ({ page }) => {
  await page.goto('/#/treino-braco');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Treinar o braço');
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByTestId('enunciado')).toContainText('Toque um');
  const braco = page.getByRole('group', { name: 'Braço para responder' });
  await expect(braco.getByRole('button')).toHaveCount(24); // posição V: casas 5 a 8
  await braco.getByRole('button', { name: /^Corda 1, casa 5,/ }).click();
  // Lá na 1ª corda, casa 5: ou é a nota pedida, ou vem a explicação de para onde ir.
  await expect(page.getByTestId('feedback')).toHaveText(/Isso!|mais perto está/);
  await expect(page.getByRole('button', { name: 'Próxima' })).toBeFocused();
  await expect(braco.locator('.braco-casa.marcada').first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Pergunta 2 de 10')).toBeVisible();
});

test('treino do braço: ouve a nota pelo microfone simulado', async ({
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
    await page.goto(`${baseURL}/#/treino-braco`);
    await page.getByRole('button', { name: 'Começar' }).click();
    await page.getByRole('button', { name: /ligar microfone/ }).click();
    // Lá2 tocado: acerto (se pediram Lá) ou dica sem contar erro.
    await expect(page.getByTestId('feedback')).toHaveText(/Esse é um Lá|Você tocou Lá\./, {
      timeout: 10_000,
    });
    await expect(page.getByText('Pergunta 1 de 10')).toBeVisible();
  } finally {
    await navegador.close();
  }
});
