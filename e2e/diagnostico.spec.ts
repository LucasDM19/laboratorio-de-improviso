import { expect, test } from '@playwright/test';

test('diagnóstico: três etapas e a trilha começa no nível indicado', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'diagnóstico de 10 minutos' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diagnóstico inicial');

  // Braço e ouvido: responde qualquer coisa, só para passar pelas etapas.
  for (const etapa of [1, 2]) {
    await expect(
      page.getByRole('heading', { name: new RegExp(`^Etapa ${etapa} de 3`) }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Começar esta etapa' }).click();
    for (let i = 0; i < 8; i++) {
      if (etapa === 1) {
        await page
          .getByRole('group', { name: 'Braço para responder' })
          .getByRole('button')
          .nth(i % 4)
          .click();
      } else {
        await page.getByRole('group', { name: 'Respostas' }).getByRole('button').first().click();
      }
      await page.getByRole('button', { name: /^(Próxima|Continuar)$/ }).click();
    }
  }

  // Jam sem microfone no teste: toca e termina sem notas, então começa no nível 1.
  await expect(page.getByRole('heading', { name: /^Etapa 3 de 3: Jam/ })).toBeVisible();
  await page.getByRole('button', { name: 'Começar jam' }).click();
  await page.getByRole('button', { name: 'Parar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: /^Comece no nível 1:/ })).toBeVisible();

  await page.getByRole('link', { name: 'Ir para a trilha' }).click();
  await expect(page.getByTestId('diagnostico-trilha')).toContainText(
    'Pelo diagnóstico, você começa no nível 1',
  );
});
