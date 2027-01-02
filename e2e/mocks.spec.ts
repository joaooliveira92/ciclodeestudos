import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, test } from './helpers';

async function register(page: Page, title: string, total: string, correct: string, subject?: [string, string, string]) {
  await page.getByRole('button', { name: 'Log mock exam' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log mock exam' });
  await dialog.getByRole('textbox', { name: 'Title' }).fill(title);
  await dialog.getByRole('textbox', { name: 'Questions done' }).fill(total);
  await dialog.getByRole('textbox', { name: 'Correct answers', exact: true }).fill(correct);
  if (subject) {
    await dialog.getByRole('button', { name: 'Add subject' }).click();
    await choose(dialog.getByRole('combobox', { name: 'Subject' }), subject[0]);
    await dialog.getByRole('textbox', { name: `Done in ${subject[0]}` }).fill(subject[1]);
    await dialog.getByRole('textbox', { name: `Correct in ${subject[0]}` }).fill(subject[2]);
    await expect(dialog.locator('[data-balance]')).toHaveText(`${Number(total) - Number(subject[1])} questions missing`);
  }
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
}

test('mock exams are registered, compared, counted by subject, deleted and brought back', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#mocks');
  await expect(page.getByText('No mock exams yet')).toBeVisible();

  await register(page, 'First', '50', '30', ['Notarial Practice', '20', '15']);
  await register(page, 'Second', '50', '40');
  const list = page.locator('[data-mocks] > li');
  await expect(list).toHaveText([/Second.*80.0%.*\+20 pts from the previous one/, /First.*60.0%/]);
  await expect(page.getByRole('region', { name: 'Progression' }).locator('svg.recharts-surface')).toContainText('80%');

  await open(page, '#progress');
  await expect(page.locator('[data-areas]').getByRole('row', { name: /Notarial Practice/ })).toContainText('75.0%');

  await open(page, '#mocks');
  await page.getByRole('button', { name: 'Delete First' }).click();
  await expect(list).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(list).toHaveCount(2);
  await page.reload();
  await list.nth(1).getByText('By subject').click();
  await expect(list.nth(1)).toContainText('15 of 20');
});
