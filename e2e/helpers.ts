import { test as base, expect, type Locator, type Page } from '@playwright/test';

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
      // A panel slides up as it scrolls into view. On a busy machine it can still be moving between the press
      // and the release of a click, which then misses its button.
      await page.addInitScript(() =>
        addEventListener('DOMContentLoaded', () => {
          const style = document.createElement('style');
          style.textContent = 'main .panel { animation: none !important }';
          document.head.append(style);
        }),
      );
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
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
}

export async function addSubject(page: Page, name: string) {
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: /Add subject/ }).first();
  await search.fill(name);
  await search.press('Enter');
  await expect(dialog.getByRole('textbox', { name: `Name of ${name}` })).toHaveValue(name);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
}

/** Removes a subject through its menu in the subject manager. */
export async function removeSubject(dialog: Locator, name: string) {
  await dialog.getByRole('button', { name: `Actions for ${name}` }).click();
  await dialog.getByRole('menuitem', { name: 'Remove' }).click();
}

/** Opens a select and takes the option named `name`. */
export async function choose(select: Locator, name: string | RegExp) {
  await select.click();
  await select.page().getByRole('option', { name, exact: true }).click();
}

/** The value shown beside a caption in a description list. */
export const shown = (scope: Locator, caption: string) => scope.locator(`dt:text-is("${caption}") + dd`);

/** Chooses a `MM/DD/YYYY` date in the calendar of the button named `label`. */
export async function pickDate(page: Page, label: string, date: string) {
  const [month, day, year] = date.split('/').map(Number);
  await page.getByRole('button', { name: new RegExp(`^${label}:`) }).click();
  const calendar = page.getByRole('dialog', { name: label, exact: true });
  const selects = calendar.getByRole('combobox');
  await choose(selects.last(), String(year));
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(year, month - 1));
  await choose(selects.first(), new RegExp(`^${monthName.replace('.', '')}`, 'i'));
  await calendar.locator(`[data-day="${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}"] button`).click();
  await expect(calendar).toBeHidden();
}

export const dateButton = (page: Page, label: string) => page.getByRole('button', { name: new RegExp(`^${label}:`) });

/** The value of a pass in the table or the cards, such as `R1 of Notarial Practice`; its name carries date and result. */
export const roundButton = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name},`) });

/** Opens the popover where a pass's result and date are typed. */
export async function openRound(page: Page, name: string) {
  await roundButton(page, name).click();
  const popover = page.getByRole('dialog', { name, exact: true });
  await expect(popover).toBeVisible();
  return popover;
}

/** Types the hours of the same weekdays on every day, on the cycle page; a new week has none. */
export async function fillWeek(page: Page, hours: number) {
  await open(page, '#cycle');
  for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
    const field = page.getByRole('textbox', { name: `Net hours on ${day}` });
    await field.fill(String(hours));
    await field.press('Enter');
  }
  await expect(page.getByRole('status').filter({ hasText: 'Changes saved' })).toBeAttached();
}
