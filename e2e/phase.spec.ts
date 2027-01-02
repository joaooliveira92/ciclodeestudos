import { addSubject, choose, expect, fillWeek, open, pickDate, test } from './helpers';

test('the post-notice phase is proposed near the exam, and changes nothing until it is confirmed', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await fillWeek(page, 2);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Databases');
  // A topic first studied long ago, so its review is due in the pre-notice phase.
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await choose(add.getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/01/2030');
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add).toBeHidden();
  await expect(page.getByRole('columnheader', { name: 'R1' })).toBeVisible();
  await open(page, '#today');
  await expect(page.getByRole('region', { name: 'Today’s reviews' })).toContainText('R1');
  await open(page, '#cycle');
  const pre = page.getByRole('region', { name: 'Pre-notice (pré-edital)' });
  // Without an exam date there is nothing to show.
  await expect(page.getByRole('region', { name: 'Weekly availability' })).toBeVisible();
  await expect(pre).toHaveCount(0);

  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'Profile' }).click();
  await pickDate(page, 'Exam date', '04/20/2030');
  await settings.getByRole('button', { name: 'Close' }).click();
  await expect(settings).toBeHidden();
  await expect(pre).toContainText('40 days to the exam. Review the post-notice changes before applying them.');

  // On a phone the dialog stays within the screen.
  const desktop = page.viewportSize()!;
  await page.setViewportSize({ width: 375, height: 812 });
  await pre.getByRole('button', { name: 'Notice published: switch to post-notice…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Switch to post-notice' });
  await expect(dialog).toBeInViewport({ ratio: 1 });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await page.setViewportSize(desktop);

  await pre.getByRole('button', { name: 'Notice published: switch to post-notice…' }).click();
  await dialog.getByRole('button', { name: 'Apply post-notice' }).click();
  await expect(dialog).toBeHidden();
  const post = page.getByRole('region', { name: 'Post-notice (pós-edital)' });
  await expect(post).toContainText('a full mock exam is due this week');
  // One studied topic may be all that was registered, so it takes the lessons to call the subject finished.
  const row = page.locator('[data-row="subject"]').filter({ hasText: 'Notarial Practice' });
  await expect(row).toContainText('1 topic');
  await expect(row).not.toContainText('Maintenance');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const manager = page.getByRole('dialog');
  for (const field of ['Lessons read of Notarial Practice', 'Total lessons of Notarial Practice']) {
    await manager.getByRole('textbox', { name: field }).fill('10');
    await manager.getByRole('textbox', { name: field }).press('Enter');
  }
  await manager.getByRole('button', { name: 'Close' }).click();
  await expect(manager).toBeHidden();
  await expect(row).toContainText('Maintenance');

  await open(page, '#today');
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('Nothing left to cover here');
  await expect(page.getByRole('region', { name: 'Today’s reviews' })).toHaveCount(0);
  await open(page, '#questions');
  await expect(page.getByRole('columnheader', { name: 'Topic' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'R1' })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Filter by status' })).toHaveCount(0);

  await open(page, '#cycle');
  await post.getByRole('button', { name: 'Back to pre-notice…' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apply pre-notice' }).click();
  await expect(pre).toBeVisible();
  await open(page, '#today');
  await expect(page.getByRole('region', { name: 'Today’s reviews' })).toContainText('R1');
});
