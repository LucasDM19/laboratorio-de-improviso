import { expect, test } from '@playwright/test';

const ROTAS = [
  '#/',
  '#/teste-microfone',
  '#/braco',
  '#/treino-braco',
  '#/base',
  '#/jam',
  '#/diario',
  '#/trilha',
  '#/trilha/pentatonica-menor',
  '#/diagnostico',
];

for (const rota of ROTAS) {
  test(`sem rolagem lateral no celular: ${rota}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'só no perfil de celular');
    await page.goto(`/${rota}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // A página não pode ficar mais larga que a tela (o braço rola dentro da própria caixa).
    const larguras = (await page.evaluate(
      '[document.documentElement.scrollWidth, window.innerWidth]',
    )) as [number, number];
    expect(larguras[0]).toBeLessThanOrEqual(larguras[1]);
  });
}
