import { addSubject, expect, open, test } from './helpers';

const PAGES = [
  ['', 'Study Cycle'],
  ['#questions', 'Question Tracker'],
  ['#progress', 'Resume and progress'],
  ['#activities', 'Activities'],
  ['#history', 'Activity history'],
  ['#new-activity', 'Log activity'],
  ['#timeline', 'Tracking'],
  ['#annual', 'Year view'],
  ['#statistics', 'Statistics'],
  ['#mocks', 'Mock exams'],
];

for (const [hash, title] of PAGES) {
  test(`${title} opens from its address`, async ({ page }) => {
    await open(page, hash);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  });
}

test('the removed progress screens have no link, shortcut or page', async ({ page }) => {
  await open(page, '#progress');
  await expect(page.getByRole('region', { name: 'Where to continue' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Progress by subject' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Where I stopped' })).toHaveCount(0);

  await page.keyboard.press('g');
  await page.keyboard.press('o');
  await expect(page).toHaveURL(/#progress$/);

  // An old bookmark opens the app's fallback page.
  await open(page, '#record');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Study Cycle');
});

test('a subject and a topic are still there after a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Test subject');

  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Test topic');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('button', { name: 'Test topic', exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Test topic', exact: true })).toBeVisible();
});

test('the theme choice survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass('light');
});

test('a second tab cannot edit until the first is closed', async ({ page, context, failures }) => {
  const first = await context.newPage();
  await open(first);

  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('The app is open in another tab');
  await expect(page.getByRole('button', { name: 'Manage subjects' })).toBeHidden();
  // The SQLite library logs the refused lock as an error. Nothing else may have failed.
  // Each engine words it its own way; Firefox logs only the library's prefix.
  expect(failures.filter((f) => !/NoModificationAllowedError|InvalidStateError|opfs-sahpool/.test(f))).toEqual([]);
  failures.length = 0;

  await first.close();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
});

test('the cycle has times before a number of subjects is typed, and a way down to it on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  // The pointer is left over a menu that opens on hover.
  await page.reload();
  await open(page, '#length');
  const cycle = page.getByRole('region', { name: 'Your cycle' });
  await expect(cycle.getByRole('listitem')).toContainText(/\d+ min/);
  await expect(page.getByText('Following the registered subjects')).toBeVisible();
  await page.getByRole('button', { name: 'See your cycle' }).click();
  await expect(page.getByRole('heading', { name: 'Your cycle' })).toBeInViewport();
});

// The page's code arrives after the address opens, so wait for what it draws.
test('Tracking with no time recorded shows its empty state', async ({ page }) => {
  await open(page, '#timeline');
  await expect(page.getByText('No time logged')).toBeVisible();
});

test('on a phone the links are at the foot, beside a button that asks what to study', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await page.reload();
  await open(page, '#cycle');
  const bar = page.locator('#timer-bar');
  await expect(page.locator('header').getByRole('link', { name: 'Activities' })).toBeHidden();
  await expect(bar.getByRole('button', { name: 'Start' })).toHaveCount(0);
  await bar.getByRole('button', { name: 'Choose what to study' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose what to study' });
  await expect(dialog.getByRole('combobox', { name: 'Subject' })).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: /Topic/ })).toBeVisible();
  await dialog.getByRole('button', { name: 'Start' }).click();
  await expect(dialog).toBeHidden();
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('on a narrow phone the tab of the open page is in view', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, '#annual');
  await expect(page.getByRole('link', { name: 'Year view' })).toBeInViewport({ ratio: 1 });
});

test('the foot links stack icon over label up to the width where they move to the top', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 360 });
  await open(page);
  await expect(page.locator('#timer-bar').getByRole('link', { name: 'Today' })).toHaveCSS('flex-direction', 'column');
});
