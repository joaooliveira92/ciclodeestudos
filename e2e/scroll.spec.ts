import { addSubject, expect, open, test } from './helpers';

test('the result panel keeps its title and totals while only its rows scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page, '#ciclo');
  for (const name of ['Matéria 1', 'Matéria 2', 'Matéria 3', 'Matéria 4', 'Matéria 5']) await addSubject(page, name);

  const panel = page.getByRole('region', { name: 'Seu ciclo' });
  const rows = panel.getByRole('list');
  expect(await rows.evaluate((list) => list.scrollHeight > list.clientHeight)).toBe(true);
  await rows.evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(panel.getByRole('heading', { name: 'Seu ciclo' })).toBeInViewport();
  await expect(panel.getByText('Total alocado')).toBeInViewport();

  // Too short to pin: the page is the only thing that scrolls.
  await page.setViewportSize({ width: 1280, height: 500 });
  expect(await rows.evaluate((list) => list.scrollHeight - list.clientHeight)).toBe(0);
});
