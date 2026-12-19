import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('backup: baixa o progresso e restaura o mesmo arquivo sem duplicar', async ({ page }) => {
  await page.goto('/#/treino-braco');
  await page.getByRole('button', { name: 'Começar' }).click();
  const braco = page.getByRole('group', { name: 'Braço para responder' });
  for (let i = 0; i < 10; i++) {
    await braco.getByRole('button', { name: /^Corda 1, casa 5,/ }).click();
    if (i < 9) await page.getByRole('button', { name: 'Próxima' }).click();
  }

  await page.goto('/#/progresso');
  await expect(page.getByTestId('relatorio-validacao')).toContainText('Dias com prática: 1 de 21');
  const baixando = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar backup (JSON)' }).click();
  const arquivo = await (await baixando).path();
  const backup = JSON.parse(await readFile(arquivo, 'utf8'));
  expect(backup).toMatchObject({ formato: 'laboratorio-de-improviso/backup', versao: 2 });
  expect(backup.tentativas).toHaveLength(10);

  await page.getByLabel(/Restaurar backup/).setInputFiles(arquivo);
  await expect(page.getByTestId('restaurar')).toContainText('O arquivo tem 10 tentativas');
  await page.getByRole('button', { name: 'Juntar com o que já tem aqui' }).click();
  await expect(page.getByTestId('aviso-progresso')).toContainText('Nada novo nesse backup');
});
