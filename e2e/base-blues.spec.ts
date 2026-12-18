import { expect, test } from '@playwright/test';

test('base de blues toca, avança os compassos e não atrasa eventos', async ({ page }) => {
  await page.goto('/#/base');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Base de blues');
  // Andamento máximo para avançar rápido.
  await page.getByRole('slider', { name: /Andamento/ }).fill('180');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.getByTestId('compasso-atual')).toHaveText(/Compasso [3-9]/, {
    timeout: 10_000,
  });
  await expect(page.locator('.grade-blues li[aria-current="step"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByTestId('compasso-atual')).toHaveText('Parado');
  await expect(page.getByTestId('atrasados')).toHaveText('Eventos atrasados: 0');
});
