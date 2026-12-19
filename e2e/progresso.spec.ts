import { expect, test } from '@playwright/test';

test('progresso: uma rodada no braço vira XP e sequência de 1 dia', async ({ page }) => {
  await page.goto('/#/progresso');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Seu progresso');
  await expect(page.getByTestId('xp-total')).toHaveText('0');

  await page.goto('/#/treino-braco');
  await page.getByRole('button', { name: 'Começar' }).click();
  const braco = page.getByRole('group', { name: 'Braço para responder' });
  for (let i = 0; i < 10; i++) {
    await braco.getByRole('button', { name: /^Corda 1, casa 5,/ }).click();
    const proxima = page.getByRole('button', { name: 'Próxima' });
    if (i < 9) await proxima.click();
  }
  await expect(page.getByTestId('xp-rodada')).toContainText('XP');
  await page.getByRole('link', { name: 'Ver seu progresso' }).click();
  await expect(page.getByTestId('sequencia')).toHaveText('1');
  await expect(page.getByText('Você já praticou hoje.')).toBeVisible();
  await expect(page.getByTestId('habilidade-braco')).toContainText('nível');
});

for (const rota of ['#/ouvido', '#/progresso', '#/sessao']) {
  test(`sem rolagem lateral no celular: ${rota}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'só no perfil de celular');
    await page.goto(`/${rota}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const larguras = (await page.evaluate(
      '[document.documentElement.scrollWidth, window.innerWidth]',
    )) as [number, number];
    expect(larguras[0]).toBeLessThanOrEqual(larguras[1]);
  });
}
