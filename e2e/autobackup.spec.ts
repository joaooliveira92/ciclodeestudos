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
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill(name);
  await add.getByRole('button', { name: 'Adicionar' }).click();
  await expect(add).toBeHidden();
}

test('the picked file follows the data, across visits, until a reset', async ({ page }) => {
  await stubPicker(page);
  await open(page);
  await addSubject(page, 'Redes');
  await addTopic(page, 'Roteamento');

  await open(page, '#hoje');
  const reminder = page.getByRole('region', { name: 'Guarde uma cópia do seu histórico' });
  await reminder.getByRole('button', { name: 'Fazer automaticamente' }).click();
  await expect(reminder).toHaveCount(0);
  await expect.poll(() => written(page)).toContain('Roteamento');

  await addTopic(page, 'Sub-redes');
  await expect.poll(() => written(page)).toContain('Sub-redes');

  // A later visit without the permission: nothing is written until it is given again.
  await page.evaluate(() => localStorage.setItem('deny', '1'));
  await page.reload();
  await addTopic(page, 'Camadas');
  await open(page, '#hoje');
  const stopped = page.getByRole('region', { name: 'O backup automático parou' });
  await expect(stopped).toBeVisible();
  // Unlike the reminder, it stays above the study box.
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toContainText(['O backup automático parou', 'Estude agora']);
  expect(await written(page)).not.toContain('Camadas');
  await stopped.getByRole('button', { name: 'Reativar' }).click();
  await expect(stopped).toHaveCount(0);
  await expect.poll(() => written(page)).toContain('Camadas');

  const dialog = page.getByRole('dialog', { name: 'Configurações' });
  await page.getByRole('button', { name: 'Configurações' }).click();
  await dialog.getByRole('button', { name: 'Dados e backup' }).click();
  await expect(dialog).toContainText('Gravando em “auto.json”');
  await dialog.getByRole('button', { name: 'Restaurar padrões' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByText('O backup automático foi desligado')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Escolher arquivo' })).toBeVisible();
  expect(await written(page)).toContain('Camadas');
});
