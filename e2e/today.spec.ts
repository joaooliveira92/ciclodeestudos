import { addSubject, choose, expect, fillWeek, open, pickDate, test } from './helpers';

test('the today page guides a new student to the cycle, then opens the app on the next block', async ({ page }) => {
  await open(page);
  await expect(page).not.toHaveURL(/#today/);
  await open(page, '#today');
  await page.getByRole('button', { name: 'Build the cycle' }).click();
  await expect(page.getByRole('dialog', { name: 'Student profile' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await open(page, '#cycle');
  await addSubject(page, 'Notarial Practice');

  await open(page);
  await expect(page).toHaveURL(/#today$/);
  const study = page.getByRole('region', { name: 'Study now' });
  await expect(study).toContainText('Notarial Practice');
  await study.getByRole('button', { name: /^Start/ }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(study.getByRole('status')).toContainText('Session under way');
});

test('a review due today is recorded from the today page', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/10/2030');
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add).toBeHidden();

  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const reviews = page.getByRole('region', { name: 'Today’s reviews' });
  await reviews.getByRole('button', { name: /^R1 of Routing,/ }).click();
  const popover = page.getByRole('dialog', { name: 'R1 of Routing', exact: true });
  await popover.getByRole('textbox').first().fill('10');
  await popover.getByRole('textbox').nth(1).fill('9');
  await popover.getByRole('textbox').nth(1).press('Enter');
  await expect(reviews).toContainText('No reviews pending.');
});

test('the today page asks for a backup once there is history, until one is exported', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#today');
  const reminder = page.getByRole('region', { name: 'Keep a copy of your history' });
  await expect(reminder).toHaveCount(0);

  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add).toBeHidden();

  await open(page, '#today');
  // Studying comes first: the reminder is below the day's reviews.
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toContainText([
    'Study now',
    'Today’s reviews',
    'Keep a copy of your history',
  ]);
  const downloading = page.waitForEvent('download');
  await reminder.getByRole('button', { name: 'Export backup' }).click();
  await downloading;
  await expect(reminder).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Study now' })).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

test('the today page says how the week stands against the plan once something was studied', async ({ page }) => {
  // A Wednesday.
  await page.clock.install({ time: new Date('2030-03-13T15:00:00Z') });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await fillWeek(page, 2);
  await open(page, '#today');
  // 14 hours a week over the divisor of 3, all for one subject: a block of 280 minutes.
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('280-min block: 4 sessions of 70,');
  await expect(page.getByRole('region', { name: 'Study now' })).not.toContainText('left in this block');
  const effort = page.getByRole('region', { name: 'Your pace' });
  await expect(effort).not.toContainText('plan');

  await page.getByRole('button', { name: /^Start \d/ }).click();
  await page.clock.fastForward('01:00');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await bar.getByRole('button', { name: 'Pause' }).click();
  await bar.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save activity' }).click();
  await expect(effort).toContainText('on plan');
  await expect(effort).toContainText('follow your plan on the 5 study days left');
  // The block is now halfway, so what is left of it is what counts.
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('279 min left in this block: take it in 4 sessions');
});

test('today and the week count the session before it is saved, and ask no day for more than its plan', async ({ page }) => {
  // A Wednesday.
  await page.clock.install({ time: new Date('2030-03-13T15:00:00Z') });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await fillWeek(page, 2);
  await open(page, '#today');
  const effort = page.getByRole('region', { name: 'Your pace' });
  const today = effort.getByRole('meter', { name: 'Today' });
  const week = effort.getByRole('meter', { name: 'Week' });
  await expect(today).toHaveAttribute('aria-valuenow', '0');

  await page.getByRole('button', { name: /^Start \d/ }).click();
  // In steps: one long jump reads as time away from the app.
  for (let i = 0; i < 10; i++) await page.clock.fastForward('04:00');
  await expect(today).toHaveAttribute('aria-valuenow', '40');
  await expect(week).toHaveAttribute('aria-valuenow', '40');

  await page.getByRole('contentinfo', { name: 'Timer' }).getByRole('button', { name: 'Pause' }).click();
  await page.reload();
  await expect(today).toHaveAttribute('aria-valuenow', '40');
  await expect(week).toHaveAttribute('aria-valuenow', '40');
  // 80 minutes of today's plan are left: an equal share of the rest would ask it for more.
  await expect(effort).toContainText('Just follow your plan on the 5 study days left to finish the week.');
});

test('the today page words the split of a new block in English, with uneven sessions as a ceiling', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await fillWeek(page, 2);
  const monday = page.getByRole('textbox', { name: 'Net hours on Monday' });
  await monday.fill('1');
  await monday.press('Enter');
  await expect(monday).toHaveValue('1');
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Language' }).click();
  await page.getByRole('radio', { name: 'English (US)' }).click();
  // The page reloads with Settings open again; wait for it before closing it.
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByRole('radio', { name: 'English (US)' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();

  // `open` waits for Portuguese text. 13 hours a week over the divisor of 3: a block of 260 minutes.
  await page.goto('/#today');
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('260-min block: 3 sessions of up to 87,');
});

test('the today page offers one way to start, and brings the timer bar on request', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Banks');
  await open(page, '#today');
  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  const study = page.getByRole('region', { name: 'Study now' });
  const other = study.getByRole('button', { name: 'Study something else' });
  await expect(bar).toBeHidden();

  await other.click();
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Banks');
  await other.click();
  await expect(bar).toBeHidden();

  // The choice is kept, and the key starts what was picked.
  await other.click();
  await bar.getByRole('textbox', { name: /Countdown in minutes/ }).fill('');
  await page.locator('h1').click({ force: true });
  await page.keyboard.press('s');
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(bar).toContainText('Banks');

  // A paused session keeps the bar; discarding it puts it away again.
  await bar.getByRole('button', { name: 'Pause' }).click();
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Discard session' }).click();
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  await expect(bar).toBeHidden();

  // With the bar away, the key starts the card's block.
  await page.keyboard.press('s');
  await expect(bar).toContainText('Notarial Practice');
});

test('the today page shows where the subject was left, and starts with that topic', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#today');
  const study = page.getByRole('region', { name: 'Study now' });
  await expect(study).not.toContainText('Last topic');

  const bar = page.getByRole('contentinfo', { name: 'Timer' });
  await study.getByRole('button', { name: 'Study something else' }).click();
  await choose(bar.getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await choose(bar.getByRole('combobox', { name: 'Topic (optional)' }), '+ New topic…');
  const naming = page.getByRole('dialog', { name: 'New topic' });
  await naming.getByRole('textbox', { name: 'Name' }).fill('Routing');
  await naming.getByRole('button', { name: 'Save' }).click();
  await expect(naming).toBeHidden();
  // The new topic is picked once it is stored, which can be after the dialog closes.
  await expect(bar.getByRole('combobox', { name: 'Topic (optional)' })).toContainText('Routing');
  await bar.getByRole('button', { name: 'Start' }).click();
  await page.clock.fastForward('01:00');
  await bar.getByRole('button', { name: 'Pause' }).click();
  await bar.getByRole('button', { name: 'Save' }).click();
  const save = page.getByRole('dialog');
  await save.locator('summary').click();
  await save.getByRole('textbox', { name: /Notes/ }).fill('stopped at page 42');
  await save.getByRole('button', { name: 'Save activity' }).click();
  await expect(save).toBeHidden();

  await page.reload();
  await expect(study).toContainText('Routing');
  await expect(study).toContainText('stopped at page 42');
  await study.getByRole('button', { name: /^Start/ }).click();
  await expect(bar.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(bar).toContainText('Routing');
});
