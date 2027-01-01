import { addSubject, choose, expect, open, test } from './helpers';

test('the year shows what was recorded, and follows edits and deletes', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-07-15T12:00:00-03:00'));
  await open(page);
  await addSubject(page, 'Notarial Practice');

  await open(page, '#new-activity');
  const main = page.getByRole('main');
  await choose(main.getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await main.getByLabel('Start').fill('08:00');
  await main.getByRole('textbox', { name: 'Focus time (min)' }).fill('90');
  await main.getByRole('textbox', { name: 'Pages read (optional)' }).fill('25');
  await main.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();

  await page.goto('/#annual');
  const totals = page.getByLabel('Year totals');
  await expect(totals).toContainText('1h 30m');
  await expect(totals).toContainText('25');
  await expect(page.getByRole('group', { name: 'Comparison with the year before' })).toContainText('Nothing to compare with');
  await expect(page.getByLabel('Streaks')).toContainText('1 day');

  const year = page.getByRole('group', { name: 'Days of 2026' });
  await expect(year.getByRole('button')).toHaveCount(365);
  const today = year.getByRole('button', { name: '07/15/2026: 1h 30m' });
  await expect(today).toHaveAttribute('data-level', '4');
  await today.click();
  const details = page.getByRole('region', { name: 'Details of 07/15/2026' });
  await expect(details).toContainText('Pages read: 25');
  await today.press('ArrowDown');
  await expect(year.getByRole('button', { name: '07/16/2026: no study' })).toBeFocused();

  await details.getByRole('link', { name: /Notarial Practice/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.goto('/#annual');
  await expect(year.getByRole('button', { name: '07/15/2026: no study' })).toBeVisible();
  await expect(totals).not.toContainText('1h 30m');

  // Nothing recorded before this year, so there is no year to go back to.
  await expect(page.getByRole('button', { name: 'Previous year' })).toBeDisabled();
});

test('the year view follows the English language setting', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-07-15T12:00:00-03:00'));
  await page.addInitScript(() => localStorage.setItem('ciclo-pre-locale', 'en-US'));
  await page.goto('/#annual');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Year view');
  await expect(page.getByLabel('Year totals')).toContainText('Pages');
  await expect(page.getByRole('group', { name: 'Days of 2026' }).getByRole('button', { name: '07/15/2026: no study' })).toBeVisible();
});
