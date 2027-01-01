import { addSubject, dateButton, expect, open, openRound, pickDate, roundButton, test } from './helpers';

test('a day stops at 24 hours', async ({ page }) => {
  await open(page);
  const monday = page.getByRole('textbox', { name: 'Net hours on Monday' });
  await monday.fill('100');
  await monday.press('Enter');
  await expect(monday).toHaveValue('24');
});

test('a name already in use is refused, with a reason', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Banks');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByRole('textbox', { name: 'Name of Banks' });
  await name.fill('notarial practice');
  await name.press('Enter');
  await expect(dialog.getByRole('status')).toContainText('There is already a subject called “notarial practice”');
  await expect(name).toHaveValue('Banks');
});

test('a future or out of order date is refused, with a reason', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/10/2020');
  await dialog.getByRole('button', { name: 'Add' }).click();

  const cell = await openRound(page, 'R1 of Routing');
  const date = dateButton(page, 'R1 of Routing: date');
  await expect(date).toContainText('03/11/2020');
  await pickDate(page, 'R1 of Routing: date', '01/01/2020');
  await expect(cell.getByRole('alert')).toContainText('Dates out of order');
  await expect(date).toContainText('03/11/2020');

  // A result is dated today, and once done the date cannot be in the future.
  const total = page.getByRole('textbox', { name: 'R1 of Routing: questions done' });
  const correct = page.getByRole('textbox', { name: 'R1 of Routing: correct' });
  await total.fill('10');
  await correct.fill('9');
  await correct.press('Enter');
  await expect(roundButton(page, 'R1 of Routing')).toContainText('90.0%');
  await openRound(page, 'R1 of Routing');
  const nextYear = new Date().getFullYear() + 1;
  await pickDate(page, 'R1 of Routing: date', `01/01/${nextYear}`);
  await expect(cell.getByRole('alert')).toContainText('its date can’t be in the future');

  // Erasing the result hands the review back to the schedule.
  await total.fill('');
  await correct.fill('');
  await correct.press('Enter');
  await expect(roundButton(page, 'R1 of Routing')).toHaveAccessibleName(/03\/11\/2020/);

  // Esc discards what was typed, a refused value included.
  await openRound(page, 'R1 of Routing');
  await total.fill('5');
  await total.press('Escape');
  await expect(cell).toBeHidden();
  await openRound(page, 'R1 of Routing');
  await expect(total).toHaveValue('');
});
