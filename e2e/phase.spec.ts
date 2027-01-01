import { addSubject, expect, fillWeek, pickDate, test } from './helpers';

test('the post-notice phase is proposed near the exam, and changes nothing until it is confirmed', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await fillWeek(page, 2);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Databases');
  const pre = page.getByRole('region', { name: 'Pre-notice (pré-edital)' });
  await expect(pre.getByRole('button', { name: 'Notice published: switch to post-notice…' })).toBeDisabled();

  await pre.getByRole('button', { name: 'Set the date' }).click();
  const settings = page.getByRole('dialog');
  await pickDate(page, 'Exam date', '04/20/2030');
  await settings.getByRole('button', { name: 'Close' }).click();
  await expect(settings).toBeHidden();
  await expect(pre).toContainText('40 days to the exam. Review the post-notice changes before applying them.');

  await pre.getByRole('button', { name: 'Notice published: switch to post-notice…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Switch to post-notice' });
  await dialog.getByRole('checkbox', { name: 'Databases is new in the notice' }).click();
  await expect(dialog).toContainText('1.0 → 1.3');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Weight of Databases: 1.3x' })).toHaveCount(0);

  await pre.getByRole('button', { name: 'Notice published: switch to post-notice…' }).click();
  await dialog.getByRole('checkbox', { name: 'Databases is new in the notice' }).click();
  await dialog.getByRole('button', { name: 'Apply post-notice' }).click();
  await expect(dialog).toBeHidden();
  const post = page.getByRole('region', { name: 'Post-notice (pós-edital)' });
  await expect(post).toContainText('a full mock exam is due this week');
  await expect(page.getByRole('button', { name: 'Weight of Databases: 1.3x' })).toBeVisible();

  await post.getByRole('button', { name: 'Back to pre-notice…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apply pre-notice' }).click();
  await expect(pre).toBeVisible();
  await expect(page.getByRole('button', { name: 'Weight of Databases: 1.3x' })).toHaveCount(0);
});
