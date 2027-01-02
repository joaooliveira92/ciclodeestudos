import { choose, expect, open, test } from './helpers';
import type { Page } from '@playwright/test';

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('a subject shared by two areas keeps one set of topics, and every change survives a reload', async ({ page, failures }) => {
  await open(page, '#catalog');
  const areas = column(page, 'Areas');
  const subjects = column(page, 'Subjects');
  const topics = column(page, 'Topics');
  await expect(areas.getByRole('button', { name: 'Tribunais' })).toBeVisible();

  // A new area takes an existing subject, with a weight of its own.
  await areas.getByRole('textbox', { name: 'New area' }).fill('My exam');
  await areas.getByRole('textbox', { name: 'New area' }).press('Enter');
  await expect(areas.getByRole('textbox', { name: 'Name of area My exam' })).toBeVisible();
  await choose(subjects.getByRole('combobox', { name: 'Link an existing subject' }), /^Direito Administrativo$/);
  const weight = subjects.getByRole('textbox', { name: 'Weight of Direito Administrativo in this area' });
  await weight.fill('4');
  await weight.press('Enter');

  await topics.getByRole('textbox', { name: 'New topic' }).fill('Shared topic');
  await topics.getByRole('textbox', { name: 'New topic' }).press('Enter');
  await areas.getByRole('button', { name: 'Tribunais' }).click();
  await subjects.getByRole('button', { name: /^Direito Administrativo/ }).click();
  await expect(weight).not.toHaveValue('4');
  await expect(topics.getByRole('button', { name: 'Shared topic' })).toBeVisible();

  // Names are compared without case, accents or outer spaces.
  await topics.getByRole('textbox', { name: 'New topic' }).fill('  SHARED TOPIC ');
  await topics.getByRole('textbox', { name: 'New topic' }).press('Enter');
  await expect(page.getByText(/There is already an entry called/).first()).toBeVisible();
  // The refused write is also logged by the database worker; that one report is expected.
  await expect.poll(() => failures.length).toBe(1);
  expect(failures.splice(0)[0]).toContain('There is already an entry called');
  await topics.getByRole('textbox', { name: 'New topic' }).fill('');

  // Reorder, then move to another subject.
  await topics.getByRole('button', { name: 'Shared topic' }).click();
  await topics.getByRole('button', { name: 'Move Shared topic up' }).click();
  await choose(topics.getByRole('combobox', { name: 'Move Shared topic to another subject' }), /^Direito Constitucional$/);
  await expect(topics.getByRole('textbox', { name: 'Title of topic Shared topic' })).toBeHidden();
  await areas.getByRole('button', { name: 'My exam' }).click();
  await areas.getByRole('button', { name: 'Move My exam up' }).click();

  await page.reload();
  await areas.getByRole('button', { name: 'My exam' }).click();
  await expect(weight).toHaveValue('4');
  await expect(topics.getByRole('button', { name: 'Shared topic' })).toHaveCount(0);
  await areas.getByRole('button', { name: 'All subjects' }).click();
  await subjects.getByRole('button', { name: /^Direito Constitucional \d/ }).click();
  await expect(topics.getByRole('button', { name: 'Shared topic' })).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Search areas, subjects and topics' });
  await search.fill('shared topic');
  await expect(subjects.getByRole('listitem')).toHaveCount(1);
});

test('removing what has records says how many there are before anything changes', async ({ page }) => {
  await open(page, '#catalog');
  const areas = column(page, 'Areas');
  const subjects = column(page, 'Subjects');
  await subjects.getByRole('button', { name: /^Auditoria \d/ }).click();
  await subjects.getByRole('button', { name: 'Add Auditoria to the cycle' }).click();
  await expect(subjects.getByRole('button', { name: /^Auditoria \d.*In your cycle/ })).toBeVisible();
  await page.goto('/#new-activity');
  const form = page.getByRole('region', { name: 'Log activity' });
  await choose(form.getByRole('combobox', { name: 'Subject' }), 'Auditoria');
  await form.getByLabel('Start').fill('08:15');
  await form.getByRole('textbox', { name: 'Focus time (min)' }).fill('30');
  await form.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendar' })).toBeVisible();

  await open(page, '#catalog');
  await subjects.getByRole('button', { name: /^Auditoria \d/ }).click();
  await subjects.getByRole('button', { name: 'Delete Auditoria' }).click();
  const dialog = page.getByRole('dialog', { name: /Delete the subject/ });
  await expect(dialog.locator('[data-impact]')).toContainText('1 logged activity');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await subjects.getByRole('button', { name: 'Unlink Auditoria from this area' }).click();
  const unlink = page.getByRole('dialog', { name: /Unlink/ });
  await expect(unlink.locator('[data-impact]')).toContainText('1 logged activity');
  await unlink.getByRole('button', { name: 'Remove' }).click();
  await expect(subjects.getByRole('button', { name: /^Auditoria \d/ })).toHaveCount(0);
  await areas.getByRole('button', { name: 'All subjects' }).click();
  await expect(subjects.getByRole('button', { name: /^Auditoria \d/ })).toBeVisible();
});
