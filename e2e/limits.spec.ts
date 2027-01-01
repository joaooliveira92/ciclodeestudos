import { addSubject, dateButton, expect, open, openRound, pickDate, roundButton, test } from './helpers';

test('a day stops at 24 hours', async ({ page }) => {
  await open(page);
  const monday = page.getByRole('textbox', { name: 'Net hours on Segunda' });
  await monday.fill('100');
  await monday.press('Enter');
  await expect(monday).toHaveValue('24');
});

test('a name already in use is refused, with a reason', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await addSubject(page, 'Banks');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByRole('textbox', { name: 'Name of Banks' });
  await name.fill('networks');
  await name.press('Enter');
  await expect(dialog.getByRole('status')).toContainText('There is already a subject called “networks”');
  await expect(name).toHaveValue('Banks');
});

test('a future or out of order date is refused, with a reason', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/10/2020');
  await dialog.getByRole('button', { name: 'Add' }).click();

  const cell = await openRound(page, 'R1 de Routing');
  const date = dateButton(page, 'R1 de Routing: date');
  await expect(date).toContainText('03/11/2020');
  await pickDate(page, 'R1 de Routing: date', '01/01/2020');
  await expect(cell.getByRole('alert')).toContainText('Datas fora de ordem');
  await expect(date).toContainText('03/11/2020');

  // A result is dated today, and once done the date cannot be in the future.
  const total = page.getByRole('textbox', { name: 'R1 of Routing: questions done' });
  const correct = page.getByRole('textbox', { name: 'R1 of Routing: correct' });
  await total.fill('10');
  await correct.fill('9');
  await correct.press('Enter');
  await expect(roundButton(page, 'R1 de Routing')).toContainText('90,0%');
  await openRound(page, 'R1 de Routing');
  const nextYear = new Date().getFullYear() + 1;
  await pickDate(page, 'R1 de Routing: date', `01/01/${nextYear}`);
  await expect(cell.getByRole('alert')).toContainText('its date can’t be in the future');

  // Erasing the result hands the review back to the schedule.
  await total.fill('');
  await correct.fill('');
  await correct.press('Enter');
  await expect(roundButton(page, 'R1 de Routing')).toHaveAccessibleName(/11\/03\/2020/);

  // Esc discards what was typed, a refused value included.
  await openRound(page, 'R1 de Routing');
  await total.fill('5');
  await total.press('Escape');
  await expect(cell).toBeHidden();
  await openRound(page, 'R1 de Routing');
  await expect(total).toHaveValue('');
});
