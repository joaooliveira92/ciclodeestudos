import { choose, dateButton, expect, open, pickDate, test } from './helpers';

test('a brand-new student is set up step by step, with a gradual start', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await open(page, '#today');
  await page.getByRole('button', { name: 'Build the cycle' }).click();

  const wizard = page.getByRole('dialog', { name: 'Student profile' });
  await wizard.getByRole('button', { name: 'Next' }).click();
  await expect(wizard.getByText('Enter your name.')).toBeVisible();
  await wizard.getByRole('textbox', { name: 'Name' }).fill('Ana');
  await choose(wizard.getByRole('combobox', { name: 'Field or career' }), /rea Fiscal$/);
  await expect(wizard.getByRole('listitem').filter({ hasText: /Direito Tribut.rio/ })).toBeVisible();
  await wizard.getByRole('button', { name: 'Next' }).click();

  const routine = page.getByRole('dialog', { name: 'Goal and routine' });
  await routine.getByRole('button', { name: 'Back' }).click();
  await expect(wizard.getByRole('textbox', { name: 'Name' })).toHaveValue('Ana');
  await wizard.getByRole('button', { name: 'Next' }).click();

  // Each field explains itself: on hover, and on a click for a screen with none.
  await routine.getByRole('button', { name: 'About: Study experience' }).hover();
  await expect(page.getByText('is offered a gentler start')).toBeVisible();
  await routine.getByRole('button', { name: 'About: Study hours a day' }).click();
  await expect(page.getByText('breaks left out')).toBeVisible();
  // Escape closes the note, not the set-up.
  await page.keyboard.press('Escape');
  await expect(page.getByText('breaks left out')).toBeHidden();
  await expect(routine).toBeVisible();

  await routine.getByRole('textbox', { name: 'Study goal' }).fill('Revenue Service');
  await pickDate(page, 'Exam date', '03/01/2030');
  await expect(routine.getByText('The exam date must be after today.')).toBeVisible();
  await pickDate(page, 'Exam date', '09/15/2030');
  await expect(dateButton(page, 'Exam date')).toContainText('09/15/2030');

  const hours = routine.getByRole('textbox', { name: 'Study hours a day' });
  await hours.fill('3');
  await expect(routine.getByRole('button', { name: 'Apply gradual ramp-up' })).toHaveCount(0);
  await hours.fill('5');
  await expect(routine).toContainText('35 h a week');
  await routine.getByRole('button', { name: 'Apply gradual ramp-up' }).click();
  await expect(routine).toContainText('to 5 h in week 6');
  await expect(routine).toContainText('21 h a week');
  await routine.getByRole('button', { name: 'Next' }).click();
  const style = page.getByRole('dialog', { name: 'Scheduling style' });
  await expect(style.getByRole('button', { name: 'Proportional' })).toHaveAttribute('aria-pressed', 'true');
  await style.getByRole('button', { name: 'Fixed' }).click();
  await style.getByRole('button', { name: '50 min' }).click();
  await style.getByRole('button', { name: 'Finish and build the cycle' }).click();

  await expect(page).toHaveURL(/#cycle$/);
  const monday = page.getByRole('textbox', { name: 'Net hours on Monday' });
  await expect(monday).toHaveValue('3');

  // The chosen style is in use, and can be changed here.
  const tabs = page.getByRole('navigation', { name: 'Study Cycle pages' });
  await tabs.getByRole('link', { name: 'Cycle length' }).click();
  const length = page.getByRole('region', { name: 'Cycle length' });
  await expect(length.getByRole('button', { name: 'Fixed' })).toHaveAttribute('aria-pressed', 'true');
  await expect(length).toContainText('sum of the blocks');
  await length.getByRole('button', { name: 'Proportional' }).click();
  await expect(length).toContainText('weekly hours ÷ 3');
  await length.getByRole('button', { name: 'Fixed' }).click();
  await expect(length.getByRole('button', { name: '50 min' })).toHaveAttribute('aria-pressed', 'true');

  // The subjects of the area are there to study.
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText(/Direito Tribut.rio/);

  // Two weeks later the ramp-up takes its first step.
  await page.clock.setSystemTime(new Date('2030-03-25T15:00:00Z'));
  await open(page, '#cycle');
  await page.reload();
  await expect(monday).toHaveValue('3.5');
});

test('an area outside the list adds no subjects, and the button then goes straight to the cycle', async ({ page }) => {
  await open(page, '#today');
  await page.getByRole('button', { name: 'Build the cycle' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Bia');
  await dialog.getByRole('combobox', { name: 'Field or career' }).fill('Astronomy');
  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByRole('textbox', { name: 'Study goal' }).fill('Entrance exam');
  await dialog.getByRole('checkbox', { name: 'No date yet' }).click();
  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByRole('button', { name: 'Finish and build the cycle' }).click();
  await expect(page).toHaveURL(/#cycle$/);

  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await page.getByRole('link', { name: 'Build the cycle' }).click();
  await expect(page).toHaveURL(/#cycle$/);
});
