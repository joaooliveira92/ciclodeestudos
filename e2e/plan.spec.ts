import { addSubject, choose, expect, fillWeek, open, test } from './helpers';

test('a tax student starts with six subjects in the cycle and two queued, and activates one', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await open(page, '#today');
  await page.getByRole('button', { name: 'Build the cycle' }).click();
  const wizard = page.getByRole('dialog', { name: 'Student profile' });
  await wizard.getByRole('textbox', { name: 'Name' }).fill('Ana');
  await choose(wizard.getByRole('combobox', { name: 'Field or career' }), /rea Fiscal$/);
  await expect(wizard.getByText(/^Saved for later: Auditoria, Legisla.+ Tribut.ria\./)).toBeVisible();
  await wizard.getByRole('button', { name: 'Next' }).click();
  const routine = page.getByRole('dialog', { name: 'Goal and routine' });
  await routine.getByRole('textbox', { name: 'Study goal' }).fill('Revenue Service');
  await routine.getByRole('checkbox', { name: 'No date yet' }).click();
  await routine.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Finish and build the cycle' }).click();

  await expect(page).toHaveURL(/#cycle$/);
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const manager = page.getByRole('dialog');
  const plan = manager.getByRole('region', { name: 'Progressive plan' });
  await expect(plan).toContainText('Pre-notice (pré-edital) · day 1 · 6 active');
  await manager.getByRole('button', { name: 'Activate Auditoria' }).click();
  await expect(plan).toContainText('7 active');
  await page.reload();
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  await expect(plan).toContainText('7 active');
});

test('the plan asks before an early ninth subject, and stopping it brings every subject back', async ({ page }) => {
  await fillWeek(page, 4);
  for (let i = 1; i <= 8; i++) await addSubject(page, `Core ${i}`);
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const manager = page.getByRole('dialog');
  const plan = manager.getByRole('region', { name: 'Progressive plan' });
  await manager.getByRole('button', { name: 'Start plan' }).click();
  await expect(plan).toContainText('8 active');
  await manager.getByRole('button', { name: 'Close' }).click();
  await expect(manager).toBeHidden();

  await addSubject(page, 'Ninth');
  await page.getByRole('navigation', { name: 'Study Cycle pages' }).getByRole('link', { name: 'Cycle length' }).click();
  const count = page.getByRole('textbox', { name: 'Number of subjects in the cycle' });
  await expect(count).toBeDisabled();
  await expect(count).toHaveAttribute('placeholder', '8');

  await page.getByRole('button', { name: 'Manage subjects' }).click();
  await manager.getByRole('button', { name: 'Activate Ninth' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('offered from day 29');
  await question.getByRole('button', { name: 'Activate' }).click();
  await expect(plan).toContainText('9 active');

  // Queued subjects can be left out of the list, and the choice is remembered.
  await manager.getByRole('button', { name: 'Actions for Ninth' }).click();
  await page.getByRole('menuitem', { name: 'Study later' }).click();
  await expect(manager.getByRole('img', { name: 'Saved for later' })).toBeVisible();
  const show = manager.getByRole('checkbox', { name: 'Show subjects saved for later (1)' });
  const ninth = manager.getByRole('textbox', { name: 'Name of Ninth' });
  await show.click();
  await expect(ninth).toHaveCount(0);
  await expect(manager.getByRole('textbox', { name: 'Name of Core 1' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  await expect(show).not.toBeChecked();
  await expect(ninth).toHaveCount(0);
  await show.click();
  await expect(ninth).toBeVisible();

  await plan.getByRole('button', { name: 'Stop plan' }).click();
  await question.getByRole('button', { name: 'Stop plan' }).click();
  await expect(plan.getByRole('button', { name: 'Start plan' })).toBeVisible();
  await expect(manager.getByRole('img', { name: 'Saved for later' })).toHaveCount(0);
});

test('starting the plan asks first when subjects would wait', async ({ page }) => {
  await fillWeek(page, 4);
  for (let i = 1; i <= 9; i++) await addSubject(page, `Core ${i}`);
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const manager = page.getByRole('dialog');
  const plan = manager.getByRole('region', { name: 'Progressive plan' });
  await manager.getByRole('button', { name: 'Start plan' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText('no time: Core 9.');
  await question.getByRole('button', { name: 'Start plan' }).click();
  await expect(plan).toContainText('8 active');
});

test('the next subject is offered on today to whoever keeps up', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await fillWeek(page, 0.25);
  await addSubject(page, 'Notarial Practice');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const manager = page.getByRole('dialog');
  await manager.getByRole('button', { name: 'Start plan' }).click();
  await manager.getByRole('button', { name: 'Close' }).click();
  await addSubject(page, 'Banks');
  await addSubject(page, 'Databases');

  // Day 61.
  await page.clock.setSystemTime(new Date('2030-05-10T15:00:00Z'));
  await page.reload();
  await open(page, '#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  await choose(form.getByRole('combobox', { name: 'Subject' }), 'Notarial Practice');
  await form.locator('input[type=time]').fill('08:00');
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill('600');
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page).toHaveURL(/#activities$/);

  await open(page, '#today');
  await page.getByRole('button', { name: 'How to study this block' }).click();
  await expect(page.getByRole('dialog')).toContainText('Aim: 50% theory, 50% questions.');
  await page.keyboard.press('Escape');
  const offer = page.getByRole('region', { name: 'Progressive plan' });
  await expect(offer).toContainText('Banks can join the cycle');
  await offer.getByRole('button', { name: 'Add Banks to the cycle' }).click();
  await expect(offer).toBeHidden();
});
