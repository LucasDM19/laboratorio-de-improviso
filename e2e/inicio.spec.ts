import { expect, test } from '@playwright/test';

test('página inicial carrega com título e exemplo do núcleo musical', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Laboratório de Improviso');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratório de Improviso');
  await expect(page.getByTestId('intervalo-exemplo')).toHaveText('3ª maior');
});
