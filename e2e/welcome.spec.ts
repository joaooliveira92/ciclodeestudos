import { expect, open, test } from './helpers';

test('a new student is led from the first screen to what to study', async ({ page }) => {
  await open(page);
  const welcome = page.getByRole('region', { name: 'Build your study plan' });
  const done = welcome.getByRole('img', { name: 'Done:' });
  await expect(done).toHaveCount(0);
  const monday = page.getByRole('textbox', { name: 'Net hours on Segunda' });
  await monday.fill('2');
  await monday.press('Enter');
  await expect(done).toHaveCount(1);

  await welcome.getByRole('button', { name: 'Add subjects' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: /Add subject/ }).first();
  await search.fill('Networks');
  await search.press('Enter');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  await welcome.getByRole('link', { name: 'See what to study today' }).click();
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('Networks');
});

test('a returning student can pick a backup from the first screen', async ({ page }) => {
  await open(page);
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'I have a backup' }).click();
  await choosing;
});
