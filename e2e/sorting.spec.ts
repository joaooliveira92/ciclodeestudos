import { addSubject, expect, open, test } from './helpers';

test('subjects are reordered by keyboard and by dragging, and stay so', async ({ page }) => {
  // Tall enough for the whole list above the timer bar: a pointer cannot drag below the window,
  // and a page that scrolls itself during the drag loses the drop.
  await page.setViewportSize({ width: 1280, height: 1300 });
  await open(page);
  for (const name of ['Redes', 'Bancos', 'Zootecnia']) await addSubject(page, name);
  const names = page.locator('[data-subject-name]');
  const handle = page.getByRole('button', { name: 'Reordenar Redes' });
  const announced = page.getByRole('status').filter({ hasText: /Redes/ });

  await handle.focus();
  await page.keyboard.press('Space');
  await expect(announced).toContainText('posição 1 de 3');
  // The library starts listening a moment after the pickup and says nothing when it does,
  // so an arrow can go unheard: press again until the row has moved.
  await expect(async () => {
    await page.keyboard.press('ArrowDown');
    await expect(announced).toContainText('posição 2 de 3', { timeout: 1000 });
  }).toPass();
  await page.keyboard.press('Space');
  await expect(names).toHaveText(['Bancos', 'Redes', 'Zootecnia']);
  await expect(handle).toBeFocused();

  const from = (await handle.boundingBox())!;
  const to = (await page.getByRole('button', { name: 'Reordenar Zootecnia' }).boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 10, to.y + 30, { steps: 15 });
  await expect(announced).toContainText('posição 3 de 3');
  await page.mouse.up();
  await expect(names).toHaveText(['Bancos', 'Zootecnia', 'Redes']);

  await page.reload();
  await expect(names).toHaveText(['Bancos', 'Zootecnia', 'Redes']);
});

test('a drop applies after the drag has scrolled the list out from under the pointer', async ({ page }) => {
  await open(page);
  for (const name of ['Redes', 'Bancos', 'Zootecnia']) await addSubject(page, name);
  // Short enough that reaching the end of the list takes an auto-scroll.
  await page.setViewportSize({ width: 1280, height: 600 });
  const handle = page.getByRole('button', { name: 'Reordenar Redes' });
  await handle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const from = (await handle.boundingBox())!;

  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, 590, { steps: 15 });
  // Held at the edge until the page stops scrolling, with every row now above the pointer.
  await expect
    .poll(() => page.evaluate(() => Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight))
    .toBe(true);
  const last = (await page.locator('ul > li').filter({ hasText: 'Zootecnia' }).boundingBox())!;
  expect(last.y + last.height).toBeLessThan(590 - 10); // the top of the dragged copy
  await page.mouse.up();

  await expect(page.locator('[data-subject-name]')).toHaveText(['Bancos', 'Zootecnia', 'Redes']);
});
