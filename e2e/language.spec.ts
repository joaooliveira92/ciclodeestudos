import { addSubject, expect, open, test } from './helpers';

test('the language is changed in the settings, stays after a reload, and can be changed back', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Direito Penal');
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('dialog', { name: 'Configurações' }).getByRole('button', { name: 'Idioma' }).click();
  await page.getByRole('radio', { name: 'English (US)' }).click();

  // The page reloads and comes back to where the choice was made.
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByRole('radio', { name: 'English (US)' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');

  // What was typed is kept, and the database answers in the same language.
  await settings.getByRole('button', { name: 'Subjects and topics' }).click();
  const topics = settings.getByRole('region', { name: 'Topics of Direito Penal' });
  await topics.getByText('Suggested topics').click();
  await expect(topics.getByRole('button', { name: 'Add the topic Penalties' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toContainText('Study Cycle');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Settings' }).click();
  await settings.getByRole('button', { name: 'Language' }).click();
  await settings.getByRole('radio', { name: 'Português (Brasil)' }).click();
  await expect(page.getByRole('dialog', { name: 'Configurações' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
});
