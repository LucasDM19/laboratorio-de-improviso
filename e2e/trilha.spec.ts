import { expect, test } from '@playwright/test';

test('trilha: lista os níveis, abre uma lição e conclui a prática do braço', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('link', { name: 'trilha de improviso' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trilha de improviso');
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(3);
  await page.getByTestId('continuar-trilha').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Antes de tudo: as notas da posição V',
  );
  await expect(page.getByRole('link', { name: /Open Music Theory/ })).toHaveAttribute(
    'href',
    /^https:\/\//,
  );

  // Responde clicando no braço: o nome acessível de cada casa diz a nota.
  // O enunciado pode usar bemol; as casas são nomeadas com sustenido.
  const SUSTENIDO: Record<string, string> = { Eb: 'D#', Ab: 'G#', Bb: 'A#' };
  await page.getByRole('button', { name: 'Começar esta etapa' }).click();
  const braco = page.getByRole('group', { name: 'Braço para responder' });
  for (let i = 0; i < 10; i++) {
    const enunciado = await page.getByTestId('enunciado').innerText();
    const lida = enunciado.match(/\(([A-G][#b]?)\)/)?.[1] ?? '';
    const classe = SUSTENIDO[lida] ?? lida;
    expect(classe).not.toBe('');
    await braco
      .getByRole('button', { name: new RegExp(`casa [5-8], .*\\(${classe}\\)$`) })
      .first()
      .click();
    if (i < 9) await page.getByRole('button', { name: 'Próxima' }).click();
  }
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('resultado-licao')).toContainText('Lição concluída!');
  await page.getByRole('link', { name: /Próxima lição/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'A caixinha da pentatônica menor',
  );
  await page.getByRole('link', { name: '← Trilha' }).click();
  await expect(page.getByText('1 de 6 lições concluídas')).toBeVisible();
});
