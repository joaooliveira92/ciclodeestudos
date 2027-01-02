import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, pickDate, roundButton, test } from './helpers';

async function openSubjects(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Subjects and topics' }).click();
  return page.getByRole('dialog', { name: 'Settings' });
}

test('a subject and its topics are registered in the settings', async ({ page }) => {
  await open(page);
  const dialog = await openSubjects(page);

  const search = dialog.getByRole('combobox', { name: 'Add subject' });
  await search.fill('Portuguese Language');
  await search.press('Enter');
  await search.press('Escape');
  const subjects = dialog.getByRole('navigation', { name: 'Subjects' });
  await expect(subjects.getByRole('button', { name: 'Portuguese Language, 0 topics' })).toHaveAttribute('aria-current', 'true');

  const input = dialog.getByRole('textbox', { name: 'New topic of Portuguese Language' });
  for (const topic of ['Grammar', 'Reading and Comprehension']) {
    await input.fill(topic);
    await input.press('Enter');
    await expect(dialog.getByRole('textbox', { name: `Name of topic ${topic}` })).toHaveValue(topic);
  }
  await input.fill('grammar');
  await input.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('already has the topic');
  // Esc clears the field first, and the dialog stays.
  await input.press('Escape');
  await expect(input).toHaveValue('');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expect(subjects.getByRole('button', { name: 'Portuguese Language, 2 topics' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  await open(page, '#questions');
  await expect(page.getByRole('button', { name: 'Grammar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reading and Comprehension', exact: true })).toBeVisible();

  const again = await openSubjects(page);
  await again.getByRole('button', { name: 'Remove topic Grammar' }).click();
  await expect(again.getByRole('textbox', { name: 'Name of topic Grammar' })).toHaveCount(0);
  await expect(again.getByRole('button', { name: 'Remove topic Reading and Comprehension' })).toBeFocused();
});

test('on a narrow screen the subject is chosen from a list box', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const dialog = await openSubjects(page);
  const search = dialog.getByRole('combobox', { name: 'Add subject' });
  for (const name of ['Notarial Practice', 'Auditing']) {
    await search.fill(name);
    await search.press('Enter');
  }
  await search.press('Escape');
  const choice = dialog.getByRole('combobox', { name: 'Subject', exact: true });
  await expect(choice).toContainText('Auditing (0 topics)');
  await choose(choice, 'Notarial Practice (0 topics)');
  await expect(dialog.getByRole('textbox', { name: 'New topic of Notarial Practice' })).toBeVisible();
});

test('the defaults are restored from the settings', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Data and backup' }).click();
  await page.getByRole('button', { name: 'Restore defaults' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Erase everything' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
});

test('the review intervals are edited in the settings', async ({ page }) => {
  // The day of the study: with no review overdue, every later one has its date.
  await page.clock.install({ time: new Date('2020-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/10/2020');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();

  const edit = async () => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Review intervals' }).click();
  };
  await edit();
  await dialog.getByRole('button', { name: 'Remove R4' }).click();
  for (const [i, days] of ['3', '6', '12'].entries()) await dialog.getByRole('textbox', { name: `Days until R${i + 1}` }).fill(days);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.getByRole('button', { name: 'Close' }).first().click();
  await expect(dialog).toBeHidden();

  await expect(roundButton(page, 'R1 of Routing')).toHaveAccessibleName(/03\/13\/2020/);
  await expect(roundButton(page, 'R3 of Routing')).toHaveAccessibleName(/03\/31\/2020/);
  await expect(page.getByRole('group', { name: 'R4 of Routing' })).toHaveCount(0);

  await open(page, '#questions');
  await edit();
  await expect(dialog.getByRole('textbox', { name: 'Days until R3' })).toHaveValue('12');
  await dialog.getByRole('button', { name: 'Add review' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Days until R4' }).fill('30');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await dialog.getByRole('button', { name: 'Close' }).first().click();
  await expect(roundButton(page, 'R4 of Routing')).toHaveAccessibleName(/04\/30\/2020/);
});
