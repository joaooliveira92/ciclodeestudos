import { addSubject, expect, open, test } from './helpers';

test('the subject manager draws the cycle as a ring, in the order of study', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Databases');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog', { name: 'Subjects and modules' });

  await dialog.getByRole('button', { name: 'Cycle', exact: true }).click();
  await expect(dialog.locator('[data-slice]')).toHaveCount(2);
  await expect(dialog.getByRole('list', { name: 'Order of study' }).getByRole('listitem')).toContainText(['Notarial Practice', 'Databases']);
  await page.screenshot({ path: test.info().outputPath('ring.png') });

  const rows = dialog.getByRole('list', { name: 'Order of study' }).getByRole('listitem');
  await rows.filter({ hasText: 'Databases' }).dragTo(rows.filter({ hasText: 'Notarial Practice' }));
  await expect(rows).toContainText(['Databases', 'Notarial Practice']);

  await dialog.getByRole('button', { name: 'List', exact: true }).click();
  await expect(dialog.getByRole('textbox', { name: 'Name of Notarial Practice' })).toBeVisible();
});

test('the subject manager’s Catalog button is the way to the catalog', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('navigation', { name: 'Study Cycle pages' }).getByRole('link')).toHaveText(['Weekly availability', 'Cycle length']);
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Catalog', exact: true }).click();
  await expect(page).toHaveURL(/#catalog$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('region', { name: 'Areas', exact: true })).toBeVisible();
});
