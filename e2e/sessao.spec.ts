import { expect, test } from '@playwright/test';

test('sessão de hoje: quatro etapas até o resumo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Começar a sessão de hoje/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sessão de hoje');
  await expect(
    page.getByRole('list', { name: 'Etapas da sessão' }).getByRole('listitem'),
  ).toHaveCount(4);

  for (let etapa = 1; etapa <= 3; etapa++) {
    await expect(page.getByRole('heading', { name: new RegExp(`^Etapa ${etapa}:`) })).toBeVisible();
    await page.getByRole('button', { name: 'Começar esta etapa' }).click();
    for (let i = 0; i < 6; i++) {
      const braco = page.getByRole('group', { name: 'Braço para responder' });
      if (etapa < 3) {
        // Arpejo pede várias notas: clica até a pergunta ser respondida.
        while (!(await page.getByRole('button', { name: /^(Próxima|Continuar)$/ }).isVisible())) {
          await braco
            .getByRole('button')
            .nth(i % 4)
            .click();
        }
      } else {
        await page.getByRole('group', { name: 'Respostas' }).getByRole('button').first().click();
      }
      await page.getByRole('button', { name: /^(Próxima|Continuar)$/ }).click();
    }
  }
  // Etapa 4: missão de jam. Sem microfone no teste, a jam toca e termina sem notas.
  await expect(page.getByRole('heading', { name: /^Etapa 4: Jam:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Começar jam' }).click();
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByTestId('resultado-missao')).toContainText('Ainda não foi desta vez');
  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(page.getByRole('heading', { name: 'Sessão concluída!' })).toBeVisible();
  await expect(page.getByTestId('resumo-sessao')).toContainText(
    /de 18 certas · missão tentada · \+\d+ XP · 1 dia seguido/,
  );
});
