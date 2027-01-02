import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, openRound, pickDate, roundButton, test } from './helpers';

/** Adds a topic to the subject and records its first study, done today. */
async function study(page: Page, subject: string, topic: string, total: number, correct: number) {
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await choose(dialog.getByRole('combobox', { name: 'Subject' }), subject);
  await dialog.getByRole('textbox', { name: 'Topic' }).fill(topic);
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await openRound(page, `Study of ${topic}`);
  await page.getByRole('textbox', { name: `Study of ${topic}: questions done` }).fill(String(total));
  const right = page.getByRole('textbox', { name: `Study of ${topic}: correct` });
  await right.fill(String(correct));
  await right.press('Enter');
  await expect(roundButton(page, `Study of ${topic}`)).toContainText('%');
}

/** Restores the app's own backup with `minutes` added as the screens for `CH estudada` stored them: no activity. */
async function restoreStudied(page: Page, minutes: number) {
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const data = async (entry: string) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await settings.getByRole('button', { name: 'Data and backup' }).click();
    await settings.getByRole('button', { name: entry }).click();
  };

  // What the export writes, kept as it is made.
  await page.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => {
      void blob.text().then((text) => ((window as { exported?: string }).exported = text));
      return create.call(URL, blob);
    };
  });
  await data('Export backup');
  await page.waitForFunction(() => (window as { exported?: string }).exported);
  const backup = JSON.parse(await page.evaluate(() => (window as { exported?: string }).exported!));
  await settings.getByRole('button', { name: 'Close' }).first().click();
  await expect(settings).toBeHidden();

  const subject_id = backup.tables.subjects[0].id;
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  backup.tables.subject_progress = [{ subject_id, studied_minutes: minutes }];
  backup.tables.study_log = [{ subject_id, date, minutes }];

  const chooser = page.waitForEvent('filechooser');
  await data('Restore backup');
  await (await chooser).element().evaluate((input, json) => {
    const files = new DataTransfer();
    files.items.add(new File([json], 'antigo.json', { type: 'application/json' }));
    (input as HTMLInputElement).files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(backup));
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await settings.getByRole('button', { name: 'Close' }).first().click();
  await expect(settings).toBeHidden();
}

async function setTarget(page: Page, percent: number) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Accuracy target' }).click();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await dialog.getByRole('textbox').fill(String(percent));
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.getByRole('button', { name: 'Close' }).first().click();
  await expect(dialog).toBeHidden();
}

test('the statistics follow the data, the subject in focus and the target', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'German');
  await open(page, '#questions');
  await study(page, 'Notarial Practice', 'Routing', 40, 20);
  await study(page, 'German', 'Syntax', 40, 36);

  await open(page, '#statistics');
  const card = (name: string) => page.getByRole('region', { name, exact: true });
  // No points are registered, so both weigh the same: (50% + 90%) / 2.
  await expect(page.locator('[data-projection]')).toContainText('70.0%');
  await expect(page.locator('[data-steps] li')).toHaveCount(1);
  await expect(page.locator('[data-steps]')).toContainText('1. Notarial Practice');

  // A higher target puts the second subject to work too.
  await setTarget(page, 95);
  await expect(page.locator('[data-steps] li')).toHaveCount(2);
  await expect(card('Emphasis at stake')).toContainText('95% correct');

  // Any number of subjects can be chosen; the menu stays open between them.
  await page.getByRole('button', { name: 'Subjects: All subjects' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'German' }).click();
  await expect(page).toHaveURL(/#statistics\/\d+$/);
  await page.getByRole('menuitemcheckbox', { name: 'Notarial Practice' }).click();
  await expect(page).toHaveURL(/#statistics\/\d+,\d+$/);
  await expect(page.locator('[data-tiles]')).toContainText('80');
  await page.getByRole('menuitemcheckbox', { name: 'Notarial Practice' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Subjects: German' })).toBeVisible();
  await expect(page.locator('[data-projection]')).toContainText('90.0%');
  await expect(page.locator('[data-tiles]')).toContainText('40');

  // The period narrows what was done, not where the student stands.
  await choose(page.getByRole('combobox', { name: 'Period' }), 'Yesterday');
  await expect(page.getByText('No dated questions in this period.')).toBeVisible();
  await expect(page.locator('[data-projection]')).toContainText('90.0%');
  await choose(page.getByRole('combobox', { name: 'Period' }), 'Today');
  await expect(page.locator('[data-tiles]')).toContainText('40');
  await page.goBack();
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/#statistics$/);
  await expect(page.locator('[data-projection]')).toContainText('70.0%');

  await card('Retention curve').getByRole('button', { name: 'Table' }).click();
  await expect(card('Retention curve').getByRole('cell', { name: '70.0%' })).toBeVisible();

  // The plots are reached and read with the keyboard.
  const plot = card('Emphasis at stake').locator('svg.recharts-surface');
  await plot.focus();
  await page.keyboard.press('ArrowRight');
  await expect(card('Emphasis at stake').getByRole('status')).toContainText('questions');

  // Everything survives a reload.
  await open(page, '#statistics');
  await expect(card('Emphasis at stake')).toContainText('95% correct');
});

test('the period panel scores net, by subject and by month, and today sums the last 7 days', async ({ page }) => {
  await open(page);
  await addSubject(page, 'German');
  await open(page, '#questions');
  await study(page, 'German', 'Syntax', 100, 80);

  await open(page, '#statistics');
  const panel = page.getByRole('region', { name: 'In the period' });
  await expect(panel.getByRole('table', { name: 'Questions by subject' }).getByRole('row', { name: /German/ })).toContainText('80.0%');
  await choose(panel.getByRole('combobox', { name: 'Scoring' }), 'Net');
  await expect(panel.getByRole('table', { name: 'Questions by subject' }).getByRole('row', { name: /German/ })).toContainText('60.0%');
  await expect(panel.getByRole('figure', { name: 'Score month by month' })).toBeVisible();

  // The choice is kept, and today's summary follows it.
  await open(page, '#today');
  await expect(page.getByRole('region', { name: 'Your pace' })).toContainText('100 questions · 60.0% net');
});

test('the subjects are ranked by accuracy and open onto their topics', async ({ page }) => {
  await open(page);
  for (const name of ['Notarial Practice', 'German', 'Banks']) await addSubject(page, name);
  await open(page, '#questions');
  await study(page, 'German', 'Syntax', 40, 36);
  await study(page, 'Notarial Practice', 'Camadas', 10, 9);
  await study(page, 'Notarial Practice', 'Routing', 40, 10);

  await open(page, '#progress');
  const areas = page.locator('[data-areas]');
  const names = areas.locator('tbody th button');
  await expect(names).toHaveText(['Notarial Practice', 'German', 'Banks']);
  await expect(areas.getByRole('row', { name: /Banks/ })).toContainText('No questions');

  await areas.getByRole('button', { name: '% correct' }).click();
  await expect(names).toHaveText(['German', 'Notarial Practice', 'Banks']);

  await areas.getByRole('button', { name: 'Notarial Practice', exact: true }).click();
  const topics = areas.locator('[data-topic]');
  await expect(topics).toHaveText([/Routing.*40.*10.*25.0%/, /Camadas.*10.*9.*90.0%/]);
  await areas.getByRole('link', { name: 'Open the questions of Notarial Practice' }).click();
  await expect(page).toHaveURL(/#questions\/\d+$/);
});

test('the countdown and the study hours start from what is recorded', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#statistics');
  await expect(page.getByText('No data yet')).toBeVisible();

  // Time typed as `CH estudada`, with no activity behind it, now only arrives in a backup.
  await restoreStudied(page, 90);

  await open(page, '#statistics');
  await page.getByRole('button', { name: 'Enter the exam date' }).click();
  await pickDate(page, 'Exam date', `12/31/${new Date().getFullYear() + 5}`);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await open(page, '#statistics');
  await expect(page.locator('[data-countdown]')).toContainText('days');
  const hours = page.getByRole('region', { name: 'Hours studied', exact: true });
  await hours.getByRole('button', { name: 'Table' }).click();
  await expect(hours.getByRole('cell', { name: '1.5' })).toBeVisible();

  // With a topic to meet a goal on, the today page says what that takes a day.
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add).toBeHidden();
  await open(page, '#today');
  await expect(page.getByRole('region', { name: 'Your pace' })).toContainText('Questions a day1 until the exam; you do 0');
});

test('a subject and a topic can have their own accuracy target', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await study(page, 'Notarial Practice', 'Routing', 40, 30);
  const accuracy = page.getByRole('row', { name: /Routing/ }).getByRole('button', { name: /^Performance/ }).locator('span').first();
  // 75% against the general 85%.
  await expect(accuracy).toHaveClass(/text-caution/);

  const settings = page.getByRole('dialog', { name: 'Settings' });
  const inSettings = async (label: string, value: string) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Subjects and topics' }).click();
    const field = settings.getByRole('textbox', { name: label });
    await field.fill(value);
    await field.press('Tab');
    await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
    await settings.getByRole('button', { name: 'Close' }).first().click();
    await expect(settings).toBeHidden();
  };

  await inSettings('Accuracy target of Notarial Practice', '70');
  await expect(accuracy).toHaveClass(/text-ok/);
  await inSettings('Accuracy target of topic Routing', '95');
  await expect(accuracy).toHaveClass(/text-danger/);

  // The topic's edit dialog shows the same value, and emptying it goes back to the subject's.
  await open(page, '#questions');
  await page.getByRole('row', { name: /Routing/ }).getByRole('button', { name: 'Routing', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit topic' });
  const own = dialog.getByRole('textbox', { name: 'Accuracy target (%)' });
  await expect(own).toHaveValue('95');
  await own.fill('');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(accuracy).toHaveClass(/text-ok/);
});
