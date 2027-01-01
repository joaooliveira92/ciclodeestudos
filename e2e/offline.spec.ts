import type { Page } from '@playwright/test';
import { addSubject, expect, open, test } from './helpers';

/** Waits until the whole app is stored and this page is served by the copy. */
const stored = (page: Page) =>
  page.waitForFunction(async () => (await navigator.serviceWorker.ready) && !!navigator.serviceWorker.controller);

test('the app opens and saves without a connection', async ({ page, context }) => {
  await open(page);
  await stored(page);
  await context.setOffline(true);

  await page.reload();
  await open(page);
  await addSubject(page, 'Redes');
  // Parts fetched only on use, the charts among them.
  for (const [hash, heading] of [['#questoes', 'Controle de Questões'], ['#estatisticas', 'Estatísticas']]) {
    await open(page, hash);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeAttached();
  }
  await open(page, '#ciclo');
  await expect(page.getByRole('button', { name: 'Gerenciar disciplinas' })).toBeVisible();
});

test('a stored app opens from the copy, not the network', async ({ page }) => {
  await open(page);
  await stored(page);
  // Marks the stored page, so that only the copy carries the mark.
  await page.evaluate(async () => {
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      const response = await cache.match('/');
      if (response) await cache.put('/', new Response((await response.text()).replace('<body>', '<body data-copy>'), response));
    }
  });
  await page.reload();
  await expect(page.locator('body[data-copy]')).toBeAttached();
});

test('nothing is stored ahead when the visitor saves data', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  await open(page);
  await page.waitForTimeout(3500);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});
