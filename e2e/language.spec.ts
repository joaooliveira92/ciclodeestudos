import { addSubject, expect, open, test } from './helpers';

test('the language changes at once, keeping what is on screen, and stays after a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Criminal Law');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Language' }).click();
  // Gone if the page loads again.
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
  await page.getByRole('radio', { name: 'Português (Brasil)' }).click();

  const settings = page.getByRole('dialog', { name: 'Configurações' });
  await expect(settings.getByRole('radio', { name: 'Português (Brasil)' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(page).toHaveTitle('Ciclo Pré · OCE');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/locales/pt-BR.webmanifest');
  expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);

  // The database answers in the same language.
  await settings.getByRole('button', { name: 'Disciplinas e assuntos' }).click();
  const topics = settings.getByRole('region', { name: 'Assuntos de Criminal Law' });
  await topics.getByText('Sugestões de assuntos').click();
  await expect(topics.getByRole('button', { name: 'Adicionar o assunto Penas' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeAttached();
  await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toContainText('Ciclo Pré');

  await page.getByRole('button', { name: 'Configurações' }).click();
  await settings.getByRole('button', { name: 'Idioma' }).click();
  await settings.getByRole('radio', { name: 'English (US)' }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
});

test.describe('in a Brazilian browser', () => {
  test.use({ locale: 'pt-BR' });

  test('the app starts in Portuguese, and old addresses still open', async ({ page }) => {
    await page.goto('/#questoes');
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Controle de Questões');
  });
});
