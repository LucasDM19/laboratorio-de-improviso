import { expect, test } from '@playwright/test';

test('explora a pentatônica no braço e navega pelo teclado', async ({ page }) => {
  await page.goto('/#/braco');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Explorar o braço');
  await page.getByLabel('Região').selectOption('v');
  const braco = page.getByRole('group', { name: /Braço com/ });
  await expect(braco.getByRole('button')).toHaveCount(24);
  // Pentatônica menor de Lá na posição V: duas notas por corda.
  await expect(braco.locator('.braco-casa.marcada')).toHaveCount(12);

  await braco.getByRole('button', { name: /^Corda 1, casa 5,/ }).click();
  await expect(page.getByTestId('ultima-casa')).toHaveText('Corda 1, casa 5: Lá, grau 1');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator(':focus')).toHaveAccessibleName(/^Corda 2, casa 5,/);

  await page.getByLabel('Rótulos').selectOption('nota');
  await expect(braco.getByRole('button', { name: /^Corda 6, casa 8,/ })).toHaveText('C');
});
