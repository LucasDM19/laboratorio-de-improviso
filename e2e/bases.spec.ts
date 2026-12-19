import { expect, test } from '@playwright/test';

test('base de blues toca, avança os compassos e não atrasa eventos', async ({ page }) => {
  const amostras: { url: string; ok: boolean }[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/amostras/')) amostras.push({ url: r.url(), ok: r.ok() });
  });
  await page.goto('/#/base');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bases para tocar junto');
  // Andamento máximo para avançar rápido.
  await page.getByRole('slider', { name: /Andamento/ }).fill('180');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.getByTestId('compasso-atual')).toHaveText(/Compasso [3-9]/, {
    timeout: 10_000,
  });
  await expect(page.locator('.grade-blues li[aria-current="step"]')).toHaveCount(1);
  // Bateria e piano gravados: 15 amostras carregadas sem erro.
  expect(amostras.length).toBeGreaterThanOrEqual(15);
  expect(amostras.filter((a) => !a.ok)).toEqual([]);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByTestId('compasso-atual')).toHaveText('Parado');
  await expect(page.getByTestId('atrasados')).toHaveText('Eventos atrasados: 0');
});

test('bossa nova toca com aro e chocalho gravados', async ({ page }) => {
  const amostras: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/amostras/') && r.ok()) amostras.push(r.url());
  });
  await page.goto('/#/base');
  await page.getByRole('combobox', { name: /Estilo/ }).selectOption('bossa');
  await page.getByRole('combobox', { name: /Tom/ }).selectOption('C');
  await page.getByRole('slider', { name: /Andamento/ }).fill('180');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await expect(page.getByTestId('compasso-atual')).toHaveText(/agora Dm7, depois G7/, {
    timeout: 10_000,
  });
  expect(amostras.some((u) => u.endsWith('aro.mp3'))).toBe(true);
  expect(amostras.some((u) => u.includes('chocalho'))).toBe(true);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByTestId('atrasados')).toHaveText('Eventos atrasados: 0');
});
