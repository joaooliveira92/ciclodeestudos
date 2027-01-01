/** That what is on record is what happened: the day of a session, the place in the cycle and the reviews. */
import type { Locator, Page } from '@playwright/test';
import { addSubject, choose, expect, fillWeek, open, roundButton, test, shown } from './helpers';

const bar = (page: Page) => page.getByRole('contentinfo', { name: 'Timer' });

/** `minutes` with the app open, in jumps short enough not to pass for having closed it. */
async function study(page: Page, minutes: number) {
  for (let left = minutes; left > 0; left -= 2) await page.clock.fastForward(Math.min(2, left) * 60_000);
}

async function start(page: Page, subject: string) {
  await choose(bar(page).getByRole('combobox', { name: 'Subject' }), subject);
  await bar(page).getByRole('button', { name: 'Start' }).click();
}

/** Opens the dialog of the running or paused session. */
async function finish(page: Page) {
  const pause = bar(page).getByRole('button', { name: 'Pause' });
  if (await pause.isVisible()) await pause.click();
  await bar(page).getByRole('button', { name: 'Save' }).click();
  return page.getByRole('dialog', { name: 'How was the session?' });
}

async function save(page: Page) {
  const dialog = await finish(page);
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  // 09:00 in Sao Paulo.
  await page.clock.install({ time: new Date('2030-03-11T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Banks');
});

test('a session paused on an earlier day takes no more time, and is saved to its own day', async ({ page }) => {
  await start(page, 'Notarial Practice');
  await study(page, 10);
  await bar(page).getByRole('button', { name: 'Pause' }).click();

  await page.clock.setSystemTime(new Date('2030-03-12T22:00:00Z'));
  await page.reload();
  await expect(bar(page).getByRole('alert')).toContainText('Session from 03/11');
  await expect(bar(page).getByRole('button', { name: 'Resume' })).toBeHidden();
  await expect(bar(page).getByRole('timer')).toHaveText(/^00:10:0/);
  await save(page);

  await page.goto('/#history');
  await expect(page.getByRole('main')).toContainText('03/11/2030');
  await expect(page.getByRole('main')).not.toContainText('03/12/2030 1 activity');
  await expect(bar(page).getByRole('button', { name: 'Start' })).toBeVisible();
});

test('a short break across midnight can still be resumed', async ({ page }) => {
  // 23:50 in Sao Paulo.
  await page.clock.setSystemTime(new Date('2030-03-12T02:50:00Z'));
  await start(page, 'Notarial Practice');
  await study(page, 5);
  await bar(page).getByRole('button', { name: 'Pause' }).click();
  await page.clock.fastForward('20:00');
  await expect(bar(page).getByRole('button', { name: 'Resume' })).toBeVisible();
});

test('time dropped overnight ends the session where it stopped', async ({ page }) => {
  await start(page, 'Notarial Practice');
  await study(page, 10);
  await page.clock.setSystemTime(new Date('2030-03-12T11:00:00Z'));
  await page.reload();
  await bar(page).getByRole('button', { name: 'Don’t count it' }).click();
  await expect(bar(page).getByRole('alert')).toContainText('Session from 03/11');
  await expect(bar(page).getByRole('timer')).toHaveText(/^00:10:0/);
  await expect(bar(page).getByRole('button', { name: 'Pause' })).toBeHidden();
});

test('a session outside the block under way leaves the cycle where it was', async ({ page }) => {
  // Hours give each block a length, so that 10 minutes leave one unfinished.
  await fillWeek(page, 2);
  await start(page, 'Notarial Practice');
  await study(page, 10);
  await save(page);

  await start(page, 'Banks');
  await study(page, 5);
  const dialog = await finish(page);
  await dialog.getByText('Add details').click();
  await expect(dialog.getByRole('checkbox', { name: 'Continue the cycle from this subject' })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/#progress');
  const resume = page.getByRole('region', { name: 'Where to continue' });
  await expect(shown(resume, 'Where I stopped')).toHaveText('Notarial Practice');
  await expect(shown(resume, 'Time elapsed (min)')).toHaveText('10');
});

test('what is typed about a session survives closing and a reload, until it is saved or discarded', async ({ page }) => {
  const notes = (dialog: Locator) => dialog.getByRole('textbox', { name: 'Notes (optional)' });
  await start(page, 'Notarial Practice');
  await study(page, 10);
  let dialog = await finish(page);
  await dialog.getByText('Add details').click();
  await notes(dialog).fill('Review NAT');
  await dialog.getByRole('textbox', { name: 'Pages read (optional)' }).fill('7');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // What was written shows without asking for it.
  dialog = await finish(page);
  await expect(notes(dialog)).toHaveValue('Review NAT');
  await page.reload();
  dialog = await finish(page);
  await expect(notes(dialog)).toHaveValue('Review NAT');
  await expect(dialog.getByRole('textbox', { name: 'Pages read (optional)' })).toHaveValue('7');

  await dialog.getByRole('button', { name: 'Close' }).click();
  await bar(page).getByRole('button', { name: 'Discard session' }).click();
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  // With no session under way the bar leaves the today page until it is asked for.
  await page.getByRole('button', { name: 'Study something else' }).click();
  await start(page, 'Notarial Practice');
  await study(page, 5);
  dialog = await finish(page);
  await expect(notes(dialog)).toBeHidden();
  await dialog.getByText('Add details').click();
  await expect(notes(dialog)).toHaveValue('');
  await notes(dialog).fill('Fim');
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('ciclo-pre.timer-draft'))).toBeNull();
});

test('a refused page count opens the details that hold it', async ({ page }) => {
  await start(page, 'Notarial Practice');
  await study(page, 10);
  const dialog = await finish(page);
  await dialog.getByText('Add details').click();
  await dialog.getByRole('textbox', { name: 'Pages read (optional)' }).fill('x');
  await dialog.getByText('Add details').click();
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Pages read (optional)' })).toBeVisible();
});

/** Logs `minutes` of `subject` by hand, leaving the `Where to continue` box as it comes. */
async function log(page: Page, subject: string, minutes: number, box: string, ticked: boolean) {
  await page.goto('/#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  await choose(form.getByRole('combobox', { name: 'Subject' }), subject);
  await form.locator('input[type="time"]').fill('08:00');
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill(String(minutes));
  await expect(form.getByRole('checkbox', { name: box })).toBeChecked({ checked: ticked });
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page).toHaveURL(/#activities$/);
}

test('a manual entry advances the cycle only for the block under way, and the move can be undone', async ({ page }) => {
  await fillWeek(page, 2);
  await log(page, 'Banks', 5, 'Continue the cycle from this subject', false);
  await page.goto('/#progress');
  const resume = page.getByRole('region', { name: 'Where to continue' });
  const stopped = shown(resume, 'Where I stopped');
  const elapsed = shown(resume, 'Time elapsed (min)');
  await expect(stopped).toHaveText('—');

  await log(page, 'Notarial Practice', 10, 'Update “Where to continue”', true);
  const moved = page.locator('.toast', { hasText: '“Where to continue” updated' });
  await expect(moved).toBeVisible();
  await page.goto('/#progress');
  await expect(stopped).toHaveText('Notarial Practice');
  await expect(elapsed).toHaveText('10');

  await moved.getByRole('button', { name: 'Undo' }).click();
  await expect(stopped).toHaveText('—');
  await expect(elapsed).toHaveText('0');
  await page.goto('/#history');
  await expect(page.getByRole('main')).toContainText('2 activities');
});

test('finishing a block by hand or on the timer can be undone', async ({ page }) => {
  await fillWeek(page, 2);
  await page.goto('/#progress');
  const resume = page.getByRole('region', { name: 'Where to continue' });
  const stopped = shown(resume, 'Where I stopped');
  const next = shown(resume, 'Next subject');
  const moved = page.locator('.toast', { hasText: '“Where to continue” updated' });
  await expect(next).toHaveText('Notarial Practice');
  await expect(resume.getByRole('textbox')).toHaveCount(0);
  await expect(resume.getByRole('combobox')).toHaveCount(0);
  await expect(resume.getByRole('button')).toHaveText(['Finish block and advance']);
  await resume.getByRole('button', { name: 'Finish block and advance' }).click();
  await expect(stopped).toHaveText('Notarial Practice');
  await moved.getByRole('button', { name: 'Undo' }).click();
  await expect(stopped).toHaveText('—');

  await start(page, 'Notarial Practice');
  await study(page, 10);
  await save(page);
  await expect(stopped).toHaveText('Notarial Practice');
  await moved.getByRole('button', { name: 'Undo' }).click();
  await expect(stopped).toHaveText('—');
});

test('a session dates the first study of a topic and records the review due', async ({ page }) => {
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await choose(add.getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add).toBeHidden();

  await choose(bar(page).getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await choose(bar(page).getByRole('combobox', { name: 'Topic (optional)' }), 'Routing');
  await bar(page).getByRole('button', { name: 'Start' }).click();
  await study(page, 10);
  await save(page);

  // One day later, without a reload in between.
  await expect(roundButton(page, 'R1 of Routing')).toHaveAccessibleName(/03\/12\/2030/);

  // A session on the day it is due records it, until the session is deleted.
  await page.clock.setSystemTime(new Date('2030-03-12T12:00:00Z'));
  await page.reload();
  await choose(bar(page).getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await choose(bar(page).getByRole('combobox', { name: 'Topic (optional)' }), 'Routing');
  await bar(page).getByRole('button', { name: 'Start' }).click();
  await study(page, 5);
  const dialog = await finish(page);
  await dialog.getByRole('textbox', { name: 'Questions done' }).fill('10');
  await dialog.getByRole('textbox', { name: 'Correct answers' }).fill('8');
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog).toBeHidden();
  await expect(roundButton(page, 'R1 of Routing')).toHaveAccessibleName(/8 of 10 correct/);

  await page.goto('/#history');
  await page.getByRole('main').getByRole('link').filter({ hasText: 'Questions done: 10' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.goto('/#questions');
  await expect(roundButton(page, 'R1 of Routing')).toHaveAccessibleName(/03\/12\/2030 · today/);
});
