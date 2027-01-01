import { addSubject, choose, expect, open, test } from './helpers';

test('a backup is exported and restored, and the restore can be undone', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  const menu = async (entry: string) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await dialog.getByRole('button', { name: 'Data and backup' }).click();
    await dialog.getByRole('button', { name: entry }).click();
  };
  const close = async () => {
    await dialog.getByRole('button', { name: 'Close' }).first().click();
    await expect(dialog).toBeHidden();
  };

  const downloading = page.waitForEvent('download');
  await menu('Export backup');
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^ciclo-pre-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  await close();

  await menu('Restore defaults');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Erase everything' }).click();
  const listed = page.getByText('Your cycle is empty');
  await close();
  await expect(listed).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await menu('Restore backup');
  await (await chooser).setFiles(path);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace' }).click();
  await expect(listed).toBeHidden();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(listed).toBeVisible();
});

test('the theme follows the system until one is picked', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  const root = page.locator('html');
  await expect(root).not.toHaveClass(/light/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveClass(/light/);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).not.toHaveClass(/light/);
  await page.reload();
  await expect(root).not.toHaveClass(/light/);
});

test('a running timer does not move to another subject when a backup is restored', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  const data = async (entry: string) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await dialog.getByRole('button', { name: 'Data and backup' }).click();
    await dialog.getByRole('button', { name: entry }).click();
  };
  const downloading = page.waitForEvent('download');
  await data('Export backup');
  const path = await (await downloading).path();
  // From here on the data is another one, which the backup knows nothing about.
  await dialog.getByRole('button', { name: 'Restore defaults' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Erase everything' }).click();
  await dialog.getByRole('button', { name: 'Close' }).first().click();
  await addSubject(page, 'Libras');

  const timer = page.getByRole('contentinfo', { name: 'Timer' });
  await choose(timer.getByRole('combobox', { name: 'Subject' }), 'Libras');
  await timer.getByRole('button', { name: 'Start' }).click();
  await expect(timer.getByRole('timer')).toBeVisible();

  const chooser = page.waitForEvent('filechooser');
  await data('Restore backup');
  await (await chooser).setFiles(path);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace' }).click();
  await expect(timer.getByRole('timer')).toBeHidden();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(timer.getByRole('timer')).toBeVisible();
  await expect(timer.getByText('Libras')).toBeVisible();
});

test('the usual topics of a discipline can be added from the suggestions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Criminal Law');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByRole('button', { name: 'Subjects and topics' }).click();
  const topics = dialog.getByRole('region', { name: 'Topics of Criminal Law' });
  await topics.getByText('Suggested topics').click();
  await topics.getByRole('button', { name: 'Add the topic Penalties', exact: true }).click();
  await expect(topics.getByRole('textbox', { name: 'Name of topic Penalties' })).toBeVisible();
  await topics.getByRole('button', { name: 'Add all' }).click();
  await expect(topics.getByText('Suggested topics')).toBeHidden();
  await expect(topics.getByRole('textbox', { name: /^Name of topic / })).toHaveCount(12);
});
