import { addSubject, expect, open, test } from './helpers';

test('the result panel keeps its title and totals while only its rows scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page, '#ciclo');
  for (const name of ['Disciplina 1', 'Disciplina 2', 'Disciplina 3', 'Disciplina 4', 'Disciplina 5']) await addSubject(page, name);

  const panel = page.getByRole('region', { name: 'Seu ciclo' });
  const rows = panel.getByRole('list');
  expect(await rows.evaluate((list) => list.scrollHeight > list.clientHeight)).toBe(true);
  await rows.evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(panel.getByRole('heading', { name: 'Seu ciclo' })).toBeInViewport();
  await expect(panel.getByText('Total alocado')).toBeInViewport();

  // Pinned once the page is scrolled, the panel ends above the timer bar.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const bar = (await page.getByRole('contentinfo', { name: 'Cronômetro' }).boundingBox())!;
  const held = (await panel.boundingBox())!;
  expect(held.y + held.height).toBeLessThanOrEqual(bar.y);

  // Too short to pin: the page is the only thing that scrolls.
  await page.setViewportSize({ width: 1280, height: 500 });
  expect(await rows.evaluate((list) => list.scrollHeight - list.clientHeight)).toBe(0);
});
