import { expect, open, test } from './helpers';

test('a new student is led from the first screen to what to study', async ({ page }) => {
  await open(page);
  const welcome = page.getByRole('region', { name: 'Monte seu plano de estudos' });
  const done = welcome.getByRole('img', { name: 'Feito:' });
  await expect(done).toHaveCount(0);
  const monday = page.getByRole('textbox', { name: 'Horas líq. de Segunda' });
  await monday.fill('2');
  await monday.press('Enter');
  await expect(done).toHaveCount(1);

  await welcome.getByRole('button', { name: 'Adicionar disciplinas' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: /Adicionar disciplina/ }).first();
  await search.fill('Redes');
  await search.press('Enter');
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog).toBeHidden();

  await welcome.getByRole('link', { name: 'Ver o que estudar hoje' }).click();
  await expect(page.getByRole('region', { name: 'Estude agora' })).toContainText('Redes');
});

test('a returning student can pick a backup from the first screen', async ({ page }) => {
  await open(page);
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Já tenho um backup' }).click();
  await choosing;
});
