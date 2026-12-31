import { test as base, expect, type Page } from '@playwright/test';

/** Every test fails on script errors, console errors and failed requests. */
export const test = base.extend<{ failures: string[] }>({
  failures: [
    async ({ page }, use) => {
      const failures: string[] = [];
      page.on('pageerror', (error) => failures.push(`script error: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') failures.push(`console error: ${message.text()}`);
      });
      page.on('requestfailed', (request) => failures.push(`failed: ${request.url()}`));
      page.on('response', (response) => {
        if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
      });
      await use(failures);
      expect(failures).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Opens a page and waits for the database. */
export async function open(page: Page, hash = '') {
  await page.goto(`/${hash}`);
  await expect(page.getByRole('status').filter({ hasText: 'Salvo no OPFS' })).toBeAttached();
}

export async function addSubject(page: Page, name: string) {
  await page.getByRole('button', { name: 'Gerenciar disciplinas' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: /Adicionar disciplina/ }).first();
  await search.fill(name);
  await search.press('Enter');
  await expect(dialog.getByRole('textbox', { name: `Nome de ${name}` })).toHaveValue(name);
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog).toBeHidden();
}

/** Chooses a `DD/MM/AAAA` date in the calendar of the button named `label`. */
export async function pickDate(page: Page, label: string, date: string) {
  const [day, month, year] = date.split('/').map(Number);
  await page.getByRole('button', { name: new RegExp(`^${label}:`) }).click();
  const calendar = page.getByRole('dialog', { name: label, exact: true });
  const selects = calendar.getByRole('combobox');
  await selects.last().selectOption(String(year));
  await selects.first().selectOption(String(month - 1));
  await calendar.locator(`[data-day="${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}"] button`).click();
  await expect(calendar).toBeHidden();
}

export const dateButton = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^${label}:`) });
