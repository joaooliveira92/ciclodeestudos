import { test as plain } from '@playwright/test';
import { addSubject, expect, open, pickDate, test, removeSubject } from './helpers';

test('a delete can be undone, from inside the dialog it was made in', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  await removeSubject(dialog, 'Notarial Practice');
  await expect(dialog.getByRole('textbox', { name: 'Name of Notarial Practice' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Undo' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Name of Notarial Practice' })).toHaveValue('Notarial Practice');
});

test('removing what has history is confirmed above the open dialog', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/10/2020');
  await add.getByRole('button', { name: 'Add' }).click();

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Subjects and topics' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  const remove = settings.getByRole('button', { name: 'Remove topic Routing' });
  const question = page.getByRole('alertdialog', { name: 'Delete topic?' });
  await remove.click();
  // Esc answers the question only, and the dialog under it stays.
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(settings).toBeVisible();
  await remove.click();
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(remove).toHaveCount(0);
  await settings.getByRole('button', { name: 'Undo' }).click();
  await expect(remove).toBeVisible();
});

// The database also logs the refusal, which the shared fixture would count as a failure.
plain('a refused write says why', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  await removeSubject(dialog, 'Notarial Practice');
  // Until the row is gone, the search counts the name as taken.
  await expect(dialog.getByRole('textbox', { name: 'Name of Notarial Practice' })).toHaveCount(0);
  // Takes the name back before undoing, so the database has to refuse.
  const search = dialog.getByRole('combobox', { name: /Add subject/ }).first();
  await search.fill('Notarial Practice');
  await search.press('Enter');
  await expect(dialog.getByRole('textbox', { name: 'Name of Notarial Practice' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Undo' }).click();
  await expect(dialog.getByRole('alert')).toContainText('There is already a subject called “Notarial Practice”');
});

// Without the fixture too: this one breaks a request on purpose.
plain('a part missing after a deploy reloads the page once, then says so', async ({ page }) => {
  let loads = 0;
  page.on('load', () => loads++);
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  await page.route('**/assets/SubjectManager-*.js', (route) => route.fulfill({ status: 404, body: '' }));
  await open(page);

  const manage = page.getByRole('button', { name: 'Manage subjects' });
  await manage.click();
  await expect.poll(() => loads).toBe(2);
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
  await manage.click();
  await expect(page.getByRole('alert')).toContainText('This part could not be loaded');
  expect(loads).toBe(2);
});
