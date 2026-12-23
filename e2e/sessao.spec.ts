import { expect, type Page, test } from '@playwright/test';

/** Responde uma etapa de braço (1 e 2) ou de ouvido (3), clicando. */
async function fazerEtapa(page: Page, etapa: number) {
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

test('sessão de hoje: quatro etapas até o resumo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Começar a sessão de hoje/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sessão de hoje');
  await expect(
    page.getByRole('list', { name: 'Etapas da sessão' }).getByRole('listitem'),
  ).toHaveCount(4);

  for (let etapa = 1; etapa <= 3; etapa++) await fazerEtapa(page, etapa);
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

test('sessão de hoje: o microfone é pedido uma vez só, mesmo lento', async ({ page }) => {
  // O pedido só responde quando o teste manda, com um som mudo.
  await page.addInitScript({
    content: `window.pedidos = 0;
      navigator.mediaDevices.getUserMedia = () => {
        window.pedidos++;
        return new Promise((r) => {
          window.liberar = () => r(new AudioContext().createMediaStreamDestination().stream);
        });
      };`,
  });
  await page.goto('/#/sessao');
  const ligar = page.getByRole('button', { name: 'Responder tocando (ligar microfone)' });
  const ouvindo = page.getByText(/^Ouvindo: /);
  await ligar.click();
  await expect(page.getByText('Abrindo o microfone…')).toBeVisible();
  // Faz a etapa 1 inteira clicando, com o microfone ainda abrindo.
  await fazerEtapa(page, 1);
  await expect(page.getByRole('heading', { name: /^Etapa 2:/ })).toBeVisible();
  await expect(page.getByText('Abrindo o microfone…')).toBeVisible();
  await page.evaluate('window.liberar()');
  await expect(ouvindo).toBeVisible();

  await fazerEtapa(page, 2);
  await expect(page.getByRole('heading', { name: /^Etapa 3:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Começar esta etapa' }).click();
  await expect(ouvindo).toBeVisible();
  await expect(ligar).toHaveCount(0);

  // A jam e o treino de arpejo usam a mesma entrada.
  const menu = page.getByRole('navigation');
  await menu.getByRole('link', { name: 'Jam' }).click();
  await page.getByRole('button', { name: 'Começar jam' }).click();
  await expect(ouvindo).toBeVisible();
  await page.getByRole('button', { name: 'Parar' }).click();
  await menu.getByRole('link', { name: 'Treinar o braço' }).click();
  await page.getByRole('combobox', { name: 'Tipo' }).selectOption({ label: 'Tocar o arpejo' });
  await page.getByRole('button', { name: 'Começar', exact: true }).click();
  await expect(ouvindo).toBeVisible();
  await expect(ligar).toHaveCount(0);
  expect(await page.evaluate('window.pedidos')).toBe(1);
});
