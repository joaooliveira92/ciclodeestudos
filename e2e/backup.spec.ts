import { addSubject, expect, open, test } from './helpers';

test('a backup is exported and restored, and the restore can be undone', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  const dialog = page.getByRole('dialog', { name: 'Configurações' });
  const menu = async (entry: string) => {
    await page.getByRole('button', { name: 'Configurações' }).click();
    await dialog.getByRole('button', { name: 'Dados e backup' }).click();
    await dialog.getByRole('button', { name: entry }).click();
  };
  const close = async () => {
    await dialog.getByRole('button', { name: 'Fechar' }).first().click();
    await expect(dialog).toBeHidden();
  };

  const downloading = page.waitForEvent('download');
  await menu('Exportar backup');
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^ciclo-pre-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  await close();

  await menu('Restaurar padrões');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar tudo' }).click();
  const listed = page.getByText('Nenhuma disciplina ainda');
  await close();
  await expect(listed).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await menu('Restaurar backup');
  await (await chooser).setFiles(path);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Substituir' }).click();
  await expect(listed).toBeHidden();

  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(listed).toBeVisible();
});

test('the theme follows the system until one is picked', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  const root = page.locator('html');
  await expect(root).not.toHaveClass(/light/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveClass(/light/);
  await page.getByRole('button', { name: 'Ativar tema escuro' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).not.toHaveClass(/light/);
  await page.reload();
  await expect(root).not.toHaveClass(/light/);
});
