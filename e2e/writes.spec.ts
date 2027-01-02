import { addSubject, choose, expect, open, openRound, pickDate, roundButton, test, removeSubject } from './helpers';

/** A write sends back only what it changed, so each kind of change has to reach the screen. */
test('results, edits and deletions show without a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');

  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await dialog.getByRole('button', { name: 'Add' }).click();

  // Typed into the pass's popover: nothing is stored until the focus leaves the pair.
  await openRound(page, 'Study of Routing');
  const total = page.getByRole('textbox', { name: 'Study of Routing: questions done' });
  const correct = page.getByRole('textbox', { name: 'Study of Routing: correct' });
  await total.fill('20');
  await total.press('Tab');
  await expect(correct).toBeFocused();
  await expect(page.getByRole('alert')).toBeHidden();
  await correct.fill('25');
  await correct.press('Enter');
  await expect(page.getByRole('alert')).toContainText('can’t exceed');
  await correct.fill('15');
  // Closing the popover by clicking away saves too.
  await page.mouse.click(5, 300);
  await expect(correct).toBeHidden();
  await expect(roundButton(page, 'Study of Routing')).toContainText('75.0%');
  await expect(page.locator('[data-summary]')).toContainText('75.0%');

  // Deleting the subject reaches the ledger through the database's foreign key.
  await open(page, '#cycle');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  await removeSubject(dialog, 'Notarial Practice');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('link', { name: 'Question Tracker' }).click();
  await expect(page.getByRole('cell').getByText('No subject')).toBeVisible();

  await page.getByRole('button', { name: 'Actions for Routing' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Routing', exact: true })).toBeHidden();
});

test('a custom period is picked on the calendar', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await dialog.getByRole('button', { name: 'Add' }).click();

  await open(page, '#statistics');
  await choose(page.getByRole('combobox', { name: 'Period' }), 'Custom period');
  await pickDate(page, 'From', '01/02/2020');
  await expect(page.getByText(/questions on \d+ of/)).toContainText('01/02/2020 to ');
});

test('the scorecard pops when a result first reaches the target, and not for a saved one', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await dialog.getByRole('button', { name: 'Add' }).click();

  const popover = await openRound(page, 'Study of Routing');
  const total = popover.getByRole('textbox', { name: 'Study of Routing: questions done' });
  const correct = popover.getByRole('textbox', { name: 'Study of Routing: correct' });
  const pop = popover.locator('.ring-pop');
  await total.fill('20');
  await correct.fill('10');
  await expect(pop).toHaveCount(0);
  await correct.fill('19');
  await expect(pop).toHaveCount(1);
  // Going below the target and back does not take the class off, so nothing replays.
  await correct.fill('10');
  await expect(pop).toHaveCount(1);
  await correct.fill('19');
  await correct.press('Enter');
  await expect(popover).toBeHidden();

  await openRound(page, 'Study of Routing');
  await expect(popover).toContainText('Target reached');
  await expect(pop).toHaveCount(0);
});
