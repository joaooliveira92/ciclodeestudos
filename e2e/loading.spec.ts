import type { Page } from '@playwright/test';
import { expect, open, test } from './helpers';

/** Parts that are not needed to show the first page. */
const PARTS = ['QuestionControl', 'ExecutionViews', 'SubjectManager', 'AvailabilityCalendar', 'Modal', 'SettingsDialog', 'DatePopup', 'QuestionStats', 'MockExams', 'AnnualOverview', 'Tracking'];

const watchParts = (page: Page) => {
  const parts = new Set<string>();
  page.on('request', (request) => {
    const part = PARTS.find((name) => request.url().includes(`/assets/${name}-`));
    if (part) parts.add(part);
  });
  return parts;
};

test('the other parts are fetched once the first page is up', async ({ page }) => {
  const parts = watchParts(page);
  await open(page);
  await expect.poll(() => parts.size).toBe(PARTS.length);
});

test('nothing is fetched ahead when the visitor saves data', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  const parts = watchParts(page);
  await open(page);
  // Longer than the app waits for an idle moment.
  await page.waitForTimeout(3500);
  expect([...parts]).toEqual([]);
});

test('a page and its part are fetched together', async ({ page }) => {
  // Saving data, so that only the link itself fetches ahead.
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  const parts = watchParts(page);
  await open(page);
  await page.getByRole('link', { name: 'Controle de Questões' }).hover();
  await page.getByRole('link', { name: 'Controle de Questões' }).click();
  await page.getByRole('link', { name: 'Estatísticas' }).hover();
  // Hovering is enough: the page is not opened.
  await expect.poll(() => [...parts]).toContain('QuestionStats');
});

test('a link opens when the mouse button goes down', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: 'Controle de Questões' }).hover();
  await page.mouse.down();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Controle de Questões');
  await page.mouse.up();
});

test('a right button press does not open a link', async ({ page }) => {
  await open(page);
  await page.getByRole('link', { name: 'Controle de Questões' }).click({ button: 'right' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ciclo Pré');
});

test('the database worker is started once, by the page itself', async ({ page }) => {
  const workers: string[] = [];
  page.on('worker', (worker) => worker.url().includes('/db.worker-') && workers.push(worker.url()));
  await open(page);
  expect(workers).toHaveLength(1);
  expect(await page.evaluate(() => '__db' in window)).toBe(true);
});
