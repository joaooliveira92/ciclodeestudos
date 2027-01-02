import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, pickDate, test, shown } from './helpers';

/** Registers subjects through the form's own selector, then an activity for the one chosen. */
async function register(page: Page, subject: string, time: string, minutes: string) {
  await page.goto('/#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  await choose(form.getByRole('combobox', { name: 'Subject' }), subject);
  await form.getByLabel('Start').fill(time);
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill(minutes);
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();
}

/** `minutes` with the app open, in jumps short enough not to pass for having closed it. */
async function study(page: Page, minutes: number) {
  for (let left = minutes; left > 0; left -= 2) await page.clock.fastForward(Math.min(2, left) * 60_000);
}

async function nameIn(page: Page, title: string, name: string) {
  const dialog = page.getByRole('dialog', { name: title });
  await dialog.getByRole('textbox', { name: 'Name' }).fill(name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
}

test('a subject and a topic are registered from the form, and the activity is edited and deleted', async ({ page }) => {
  await open(page, '#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  const subject = form.getByRole('combobox', { name: 'Subject' });
  const topic = form.getByRole('combobox', { name: 'Topic (optional)' });
  await choose(subject, '+ New subject…');
  await nameIn(page, 'New subject', 'Subject A');
  await expect(subject).toHaveText('Subject A');
  await choose(topic, '+ New topic…');
  await nameIn(page, 'New topic', 'Topic 1');
  await expect(topic).toHaveText('Topic 1');

  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Enter the start time.');
  await form.getByLabel('Start').fill('08:15');
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill('90');
  await form.getByRole('button', { name: 'Log', exact: true }).click();

  const calendar = page.getByRole('region', { name: 'Calendar' });
  await calendar.locator('[aria-current="date"]').click();
  const day = page.getByRole('dialog');
  await expect(day).toContainText('1 activity · Focus time: 1h 30m · Pauses: — · Efficiency: —');
  await day.getByRole('link', { name: /Subject A/ }).click();

  const edit = page.getByRole('region', { name: 'Edit activity' });
  await choose(edit.getByRole('combobox', { name: 'Subject' }), 'Edit subject…');
  await nameIn(page, 'Edit subject', 'Subject B');
  await choose(edit.getByRole('combobox', { name: 'Topic (optional)' }), 'Edit topic…');
  await nameIn(page, 'Edit topic', 'Topic 2');
  await edit.getByRole('textbox', { name: 'Focus time (min)' }).fill('45');
  await edit.getByRole('textbox', { name: 'Notes (optional)' }).fill('Review the chapter');
  await edit.getByRole('button', { name: 'Save' }).click();

  const recent = page.getByRole('list', { name: 'Recent activities' });
  await expect(recent).toContainText('08:15');
  await expect(recent).toContainText('Subject BTopic 2Pauses: — · Efficiency: —Review the chapter45 min');

  await page.goto('/#timeline');
  await expect(page.getByRole('list', { name: 'Time by subject' })).toContainText('45 min · 100%');

  await page.goto('/#activities');
  await recent.getByRole('link').click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(recent).toBeHidden();
  // The entry also moved the cycle, whose toast offers its own undo.
  await page.locator('.toast', { hasText: 'Activity deleted' }).getByRole('button', { name: 'Undo' }).click();
  await expect(recent.getByRole('listitem')).toHaveCount(1);
  await page.reload();
  await expect(recent.getByRole('listitem')).toHaveCount(1);
});

test('the history groups by day and filters, and the calendar changes month', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Subject A');
  await addSubject(page, 'Subject B');
  await register(page, 'Subject A', '07:00', '90');
  await register(page, 'Subject B', '10:00', '30');

  const calendar = page.getByRole('region', { name: 'Calendar' });
  await expect(calendar.locator('[aria-current="date"]')).toHaveAccessibleName(/2 activities, 2h 0m$/);
  await expect(calendar).toContainText('2h 0m this month.');
  await calendar.getByRole('button', { name: 'Previous month' }).click();
  await expect(calendar).toContainText('No activities this month.');
  await calendar.getByRole('button', { name: 'Next month' }).click();
  await expect(calendar).toContainText('2h 0m this month.');

  await page.getByRole('navigation', { name: 'Main navigation' }).filter({ visible: true }).getByRole('link', { name: 'Activities' }).click();
  await page.getByRole('link', { name: /^History/ }).click();
  const history = page.getByRole('region', { name: 'History' });
  await expect(history.getByRole('status')).toHaveText('2 activities, 2h 0m.');
  await expect(history.getByRole('listitem')).toContainText(['10:00', '07:00']);
  await choose(page.getByRole('complementary', { name: 'Filters' }).getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await expect(history.getByRole('status')).toHaveText('1 activity, 1h 30m.');
});

test('the timer leaves pauses out, survives a reload and asks how it went', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  const time = bar.getByRole('timer');
  await choose(bar.getByRole('combobox', { name: 'Subject' }), '+ New subject…');
  await nameIn(page, 'New subject', 'Subject A');
  await bar.getByRole('button', { name: 'Start' }).click();
  await study(page, 10);
  await bar.getByRole('button', { name: 'Pause' }).click();
  await page.clock.fastForward('05:00');
  await expect(time).toHaveText(/^00:10:0/);

  await page.reload();
  await expect(time).toHaveText(/^00:10:0/);
  await bar.getByRole('button', { name: 'Resume' }).click();
  await expect(bar.getByRole('button', { name: 'Save' })).toBeHidden();
  await study(page, 2);
  await bar.getByRole('button', { name: 'Pause' }).click();
  await bar.getByRole('button', { name: 'Save' }).click();
  const dialog = page.getByRole('dialog', { name: 'How was the session?' });
  // Five minutes paused and resumed from; the pause before saving doesn't count.
  await expect(dialog.locator('[data-session]')).toContainText(/Focus time00:12:0\d/);
  // Only the time, the subject, the topic and the save button show first.
  await expect(dialog).not.toContainText(/Pauses|Efficiency/);
  await expect(dialog.getByRole('textbox', { name: 'Notes (optional)' })).toBeHidden();
  await dialog.getByText('Add details').click();
  await dialog.getByRole('textbox', { name: 'Notes (optional)' }).fill('Went well');
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog).toBeHidden();
  // Saved on the today page, where the idle bar stays out of the way.
  await expect(bar).toBeHidden();

  await page.goto('/#activities');
  // Started at 12:00 UTC, which is 09:00 in Sao Paulo.
  const recent = page.getByRole('list', { name: 'Recent activities' });
  await expect(recent).toContainText('09:00');
  await expect(recent).toContainText(/Pauses: 1 \(00:05:0\d\) · Efficiency: 70.\d%Went well12 min/);
});

test('the tracking views step through periods and take custom dates', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Subject A');
  await register(page, 'Subject A', '07:00', '90');

  await page.goto('/#timeline');
  const time = page.getByRole('region', { name: 'Study time' });
  const list = time.getByRole('list', { name: 'Time by subject' });
  await expect(time).toContainText('March 2026');
  await time.getByRole('button', { name: 'Previous period' }).click();
  await expect(time).toContainText('February 2026');
  await expect(list).toBeHidden();
  await time.getByRole('button', { name: 'Next period' }).click();
  await time.getByRole('button', { name: 'By week' }).click();
  await expect(time).toContainText('03/08/2026 to 03/14/2026');
  await expect(list).toContainText('1h 30m · 100%');
  await time.getByRole('button', { name: 'All time' }).click();
  await expect(time.getByRole('button', { name: 'Previous period' })).toBeDisabled();

  await time.getByRole('button', { name: 'Custom' }).click();
  await pickDate(page, 'End date', '03/01/2026');
  await time.getByRole('button', { name: 'Update' }).click();
  await expect(list).toBeHidden();
  await time.getByRole('button', { name: 'End date: 03/01/2026' }).click();
  await page.getByRole('button', { name: 'Clear date' }).click();
  await time.getByRole('button', { name: 'Update' }).click();
  await expect(list).toContainText('1h 30m');

  await page.getByRole('button', { name: 'Timeline', exact: true }).click();
  const chart = page.getByRole('region', { name: 'Timeline' });
  await expect(chart).toContainText('per day?');
  await expect(chart).toContainText('03/08/2026 to 03/14/2026');
  await chart.getByRole('button', { name: 'By month' }).click();
  await expect(chart).toContainText('per week?');
  await chart.getByRole('button', { name: 'Table' }).click();
  await expect(chart.getByRole('row').nth(1)).toContainText('03/08/2026 to 03/14/2026');
  await chart.getByRole('button', { name: 'Previous period' }).click();
  await expect(chart).toContainText('No time logged in this period.');
  await expect(chart.getByRole('button', { name: 'By week' })).toBeVisible();
});

test('the questions of a session are recorded and count in the statistics', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Subject A');
  await page.goto('/#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  await choose(form.getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await form.getByLabel('Start').fill('08:00');
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill('30');
  await form.getByRole('textbox', { name: 'Questions done' }).fill('20');
  await form.getByRole('textbox', { name: 'Correct' }).fill('21');
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Correct answers can’t exceed the questions done.');
  await form.getByRole('textbox', { name: 'Correct' }).fill('15');
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Recent activities' })).toContainText('Questions done: 20 · Correct: 15 (75.0%)');

  await page.goto('/#statistics');
  await expect(page.locator('[data-tiles]')).toContainText('75.0%');
  await page.goto('/#progress');
  const areas = page.locator('[data-areas]');
  await areas.getByRole('button', { name: 'Subject A' }).click();
  await expect(areas.locator('[data-topic]')).toHaveText([/No topic.*20.*15.*75.0%/]);
});

test('a countdown pauses and rings at zero, and saving it records where to resume', async ({ page }) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      (window as { beeps?: number }).beeps = ((window as { beeps?: number }).beeps ?? 0) + 1;
      return create.call(this);
    };
  });
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Subject A');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await bar.getByRole('textbox', { name: /Countdown in minutes/ }).fill('2');
  await bar.getByRole('button', { name: 'Start' }).click();
  const left = bar.getByRole('timer', { name: 'Time left' });
  await page.clock.runFor('01:00');
  await expect(left).toHaveText(/^00:0(1:00|0:5\d)$/);
  // The clock can show the time studied instead, also after a reload.
  await left.dblclick();
  await expect(bar.getByRole('timer', { name: 'Study time' })).toHaveText(/^00:0(1:0\d|0:5\d)$/);
  await open(page);
  await expect(bar.getByRole('timer', { name: 'Study time' })).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'Timer' }).click();
  await expect(settings.getByRole('radio', { name: 'Elapsed time' })).toBeChecked();
  await settings.getByRole('radio', { name: 'Time left' }).check();
  await settings.getByRole('button', { name: 'Close' }).click();
  await expect(left).toBeVisible();
  await page.clock.runFor('02:00');
  await expect(bar.getByRole('alert')).toContainText('Block finished');
  // The break is on the clock, and the block can no longer be resumed.
  await expect(bar.getByRole('timer', { name: 'Break time left' })).toHaveText(/^00:0[34]:\d\d$/);
  await expect(bar).toContainText('Studied 00:02:00');
  await expect(bar.getByRole('button', { name: 'Resume' })).toBeHidden();
  expect(await page.evaluate(() => (window as { beeps?: number }).beeps)).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Silence' }).click();
  await expect(bar.getByRole('alert')).toBeHidden();

  await bar.getByRole('button', { name: 'Save' }).click();
  const dialog = page.getByRole('dialog', { name: 'How was the session?' });
  await dialog.getByRole('button', { name: 'Save activity' }).click();
  await expect(dialog).toBeHidden();
  // The next session waits for the break to end.
  await page.goto('/#today');
  const study = page.getByRole('region', { name: 'Study now' });
  await expect(study).toContainText('Break:');
  await expect(study.getByRole('button', { name: /^Start/ })).toBeHidden();
  await expect(bar.getByRole('button', { name: 'Start' })).toBeHidden();
  await page.clock.runFor('05:00');
  await expect(study.getByRole('button', { name: /^Start/ })).toBeVisible();
  await expect(bar).toBeHidden();
  await page.goto('/#progress');
  const resume = page.getByRole('region', { name: 'Where to continue' });
  await expect(shown(resume, 'Time elapsed (min)')).toHaveText('2');
  await expect(resume).toContainText('Subject A');
});

test('time with the app closed is counted only if the student says so', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Subject A');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await bar.getByRole('button', { name: 'Start' }).click();
  await study(page, 10);
  await page.clock.fastForward('09:00:00');
  await page.reload();
  await expect(bar.getByRole('alert')).toContainText('09:00:0');
  await bar.getByRole('button', { name: 'Don’t count it' }).click();
  await expect(bar.getByRole('timer')).toHaveText(/^00:10:0/);
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('time away inside a countdown is counted by default, and the answer can be undone', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Subject A');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await bar.getByRole('textbox', { name: /Countdown in minutes/ }).fill('60');
  await bar.getByRole('button', { name: 'Start' }).click();
  await expect(page).toHaveTitle(/^(01:00:00|00:59:5\d) · /);
  await page.clock.fastForward('20:00');
  await page.reload();
  const count = bar.getByRole('button', { name: 'Count it', exact: true });
  await expect(count).toHaveClass(/btn-primary/);
  await count.click();
  await expect(bar.getByRole('timer')).toHaveText(/^00:(40:0|39:5)/);
  await page.getByRole('button', { name: 'Undo' }).click();
  await bar.getByRole('button', { name: 'Don’t count it' }).click();
  await expect(bar.getByRole('timer')).toHaveText(/^00:(59:|60:|01:00:)/);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(count).toBeVisible();
});

test('a running session keeps the screen on, and the end of a countdown is notified', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as { locks?: boolean[]; notices?: string[] };
    seen.locks = [];
    seen.notices = [];
    // The real ones depend on the machine: a headless browser shows nothing and may refuse the lock.
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          const index = seen.locks!.push(true) - 1;
          const lock = { released: false, release: async () => void ((lock.released = true), (seen.locks![index] = false)) };
          return lock;
        },
      },
    });
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
    ServiceWorkerRegistration.prototype.showNotification = async (title) => void seen.notices!.push(title);
  });
  const seen = () =>
    page.evaluate(() => {
      const { locks, notices } = window as { locks?: boolean[]; notices?: string[] };
      return [locks, notices];
    });
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await addSubject(page, 'Subject A');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await bar.getByRole('textbox', { name: /Countdown in minutes/ }).fill('1');
  await bar.getByRole('button', { name: 'Start' }).click();
  await expect.poll(seen).toEqual([[true], []]);
  await page.clock.runFor('01:05');
  await expect.poll(seen).toEqual([[false], ['Block finished']]);
});

test('an alarm not yet silenced sounds again after a reload, on the first click', async ({ page }) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      (window as { beeps?: number }).beeps = ((window as { beeps?: number }).beeps ?? 0) + 1;
      return create.call(this);
    };
  });
  const beeps = () => page.evaluate(() => (window as { beeps?: number }).beeps ?? 0);
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Subject A');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Subject A');
  await bar.getByRole('textbox', { name: /Countdown in minutes/ }).fill('1');
  await bar.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor('01:05');
  await expect(bar.getByRole('alert')).toContainText('Block finished');

  await open(page);
  await expect(bar.getByRole('alert')).toContainText('Block finished');
  // Longer than the alarm lasts: the time it could not be heard does not count.
  await page.clock.runFor('02:00');
  expect(await beeps()).toBe(0);
  await page.mouse.click(5, 300);
  await expect.poll(async () => (await page.clock.runFor('00:02'), beeps())).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Silence' }).click();
});

test('the subject of the timer is found by typing part of its name', async ({ page }) => {
  await open(page);
  for (const name of ['Portuguese Language', 'Administrative Law']) await addSubject(page, name);
  const box = page.getByRole('contentinfo', { name: 'Timer' }).getByRole('combobox', { name: 'Subject' });
  // Tab accepts the suggestion, Enter the highlighted one (accents aside), and Esc keeps what was chosen.
  await box.click();
  await box.pressSequentially('adm');
  await box.press('Tab');
  await expect(box).toHaveValue('Administrative Law');
  await box.fill('p\u00f3rt');
  await box.press('Enter');
  await expect(box).toHaveValue('Portuguese Language');
  await box.fill('zzz');
  await box.press('Escape');
  await expect(box).toHaveValue('Portuguese Language');
});

test('a topic’s menu opens its history, filtered to it and reaching back to its first activity', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page, '#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  await choose(form.getByRole('combobox', { name: 'Subject' }), '+ New subject…');
  await nameIn(page, 'New subject', 'Subject A');
  await choose(form.getByRole('combobox', { name: 'Topic (optional)' }), '+ New topic…');
  await nameIn(page, 'New topic', 'Topic 1');
  await form.getByLabel('Start').fill('08:15');
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill('90');
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();

  // Long after the two weeks the history otherwise shows.
  await page.clock.setSystemTime(new Date('2026-06-10T12:00:00Z'));
  await page.goto('/#questions');
  await page.getByRole('button', { name: 'Actions for Topic 1' }).click();
  await page.getByRole('menuitem', { name: 'See history' }).click();

  const filters = page.getByRole('complementary', { name: 'Filters' });
  await expect(filters.getByRole('combobox', { name: 'Subject' })).toHaveText('Subject A');
  await expect(filters.getByRole('combobox', { name: 'Topic' })).toHaveText('Topic 1');
  await expect(page.getByRole('region', { name: 'History' }).getByRole('status')).toHaveText('1 activity, 1h 30m.');
});
