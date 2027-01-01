import type { Page } from '@playwright/test';
import { addSubject, expect, open, test as base } from './helpers';

/**
 * A profile on disk, unlike the other tests: in a temporary one, Chromium's headless shell crashes when it
 * reads the stand-in file below back from IndexedDB after a reload.
 */
const test = base.extend({
  context: async ({ playwright, launchOptions, contextOptions, baseURL }, use) => {
    const context = await playwright.chromium.launchPersistentContext('', { ...launchOptions, ...contextOptions, baseURL });
    await use(context);
    await context.close();
  },
});

/**
 * The picker is the browser's own window, which a test can't drive, so it hands out a file of the
 * private file system: a real handle, written to like any other.
 */
async function stubPicker(page: Page) {
  await page.addInitScript(() => {
    Object.assign(window, {
      showSaveFilePicker: async () => (await navigator.storage.getDirectory()).getFileHandle('auto.json', { create: true }),
    });
    const proto = FileSystemHandle.prototype as unknown as Record<string, () => Promise<string>>;
    proto.queryPermission = async () => (localStorage.getItem('deny') ? 'prompt' : 'granted');
    proto.requestPermission = async () => {
      localStorage.removeItem('deny');
      return 'granted';
    };
  });
}

const written = (page: Page) =>
  page.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('auto.json')).getFile()).text());

async function addTopic(page: Page, name: string) {
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill(name);
  await add.getByRole('button', { name: 'Add' }).click();
  await expect(add).toBeHidden();
}

test('the picked file follows the data, across visits, until a reset', async ({ page }) => {
  await stubPicker(page);
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addTopic(page, 'Routing');

  await open(page, '#today');
  const reminder = page.getByRole('region', { name: 'Keep a copy of your history' });
  await reminder.getByRole('button', { name: 'Make it automatic' }).click();
  await expect(reminder).toHaveCount(0);
  await expect.poll(() => written(page)).toContain('Routing');

  await addTopic(page, 'Subnets');
  await expect.poll(() => written(page)).toContain('Subnets');

  // A later visit without the permission: nothing is written until it is given again.
  await page.evaluate(() => localStorage.setItem('deny', '1'));
  await page.reload();
  await addTopic(page, 'Camadas');
  await open(page, '#today');
  const stopped = page.getByRole('region', { name: 'Automatic backup stopped' });
  await expect(stopped).toBeVisible();
  // Unlike the reminder, it stays above the study box.
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toContainText(['Automatic backup stopped', 'Study now']);
  expect(await written(page)).not.toContain('Camadas');
  await stopped.getByRole('button', { name: 'Resume' }).click();
  await expect(stopped).toHaveCount(0);
  await expect.poll(() => written(page)).toContain('Camadas');

  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await page.getByRole('button', { name: 'Settings' }).click();
  await dialog.getByRole('button', { name: 'Data and backup' }).click();
  await expect(dialog).toContainText('Writing to “auto.json”');
  await dialog.getByRole('button', { name: 'Restore defaults' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Erase everything' }).click();
  await expect(page.getByText('Automatic backup was turned off')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Choose file' })).toBeVisible();
  expect(await written(page)).toContain('Camadas');
});
