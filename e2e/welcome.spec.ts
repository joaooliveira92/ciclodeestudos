import { expect, open, test } from './helpers';

test('a new student is led from the first screen to what to study', async ({ page }) => {
  await open(page);
  const welcome = page.getByRole('region', { name: 'Build your study plan' });
  const done = welcome.getByRole('img', { name: 'Done:' });
  await expect(done).toHaveCount(0);
  const monday = page.getByRole('textbox', { name: 'Net hours on Monday' });
  await monday.fill('2');
  await monday.press('Enter');
  await expect(done).toHaveCount(1);

  await welcome.getByRole('button', { name: 'Add subjects' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: /Add subject/ }).first();
  await search.fill('Notarial Practice');
  await search.press('Enter');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  // With the week and the subjects in, the guide has nothing left to say.
  await expect(welcome).toBeHidden();
  await page.getByRole('link', { name: 'Today' }).first().click();
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('Notarial Practice');
});

test('a returning student can pick a backup from the first screen', async ({ page }) => {
  await open(page);
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'I have a backup' }).click();
  await choosing;
});
