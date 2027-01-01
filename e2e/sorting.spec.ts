import { addSubject, expect, open, test } from './helpers';
import type { Page } from '@playwright/test';

/** The names in cycle order: the nodes of the circle. */
const nodes = (page: Page) => page.locator('[data-subject-node]');
const order = (page: Page) => nodes(page).evaluateAll((all) => all.map((n) => n.getAttribute('data-subject-node')));
const node = (page: Page, name: string) => page.locator(`[data-subject-node="${name}"]`);

async function start(page: Page) {
  await page.setViewportSize({ width: 1280, height: 1300 });
  await open(page, '#cycle');
  for (const name of ['Networks', 'Banks', 'Zootecnia']) await addSubject(page, name);
  await node(page, 'Networks').scrollIntoViewIfNeeded();
}

test('a subject keeps the colour chosen for it', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  const trigger = dialog.getByRole('button', { name: 'Colour of Networks' });
  await trigger.click();
  await dialog.getByRole('menuitemradio', { name: 'Pink' }).click();
  await expect(trigger.locator('[data-subject-color]')).toHaveAttribute('data-subject-color', '5');
  await dialog.getByRole('button', { name: 'New module' }).click();
  const module = dialog.getByRole('button', { name: 'Colour of Module 1' });
  await module.click();
  await dialog.getByRole('menuitemradio', { name: 'Green', exact: true }).click();
  await expect(module.locator('[data-subject-color]')).toHaveAttribute('data-subject-color', '6');
  await open(page, '#cycle');
  await page.reload();
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  await expect(trigger.locator('[data-subject-color]')).toHaveAttribute('data-subject-color', '5');
  await expect(module.locator('[data-subject-color]')).toHaveAttribute('data-subject-color', '6');
});

test('subjects are reordered by keyboard, menu and dragging, and stay so', async ({ page }) => {
  await start(page);

  await node(page, 'Networks').focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect.poll(() => order(page)).toEqual(['Banks', 'Networks', 'Zootecnia']);

  await node(page, 'Zootecnia').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Actions for Zootecnia' }).click();
  await page.getByRole('menuitem', { name: 'Start the cycle with it' }).click();
  await expect.poll(() => order(page)).toEqual(['Zootecnia', 'Banks', 'Networks']);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.waitForTimeout(600); // the nodes glide into place

  // Drag the first node onto the place of the second.
  const from = (await node(page, 'Zootecnia').boundingBox())!;
  const to = (await node(page, 'Banks').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 });
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(['Banks', 'Zootecnia', 'Networks']);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.reload();
  await expect.poll(() => order(page)).toEqual(['Banks', 'Zootecnia', 'Networks']);
});

test('emphasis is set in a node popover and changes its share', async ({ page }) => {
  await start(page);
  await node(page, 'Networks').click();
  const popover = page.getByRole('dialog', { name: 'Networks' });
  const value = popover.getByRole('textbox', { name: 'Emphasis value of Networks' });
  await value.fill('2');
  await value.press('Enter');
  await expect(popover).toContainText('50% of the cycle');
  await popover.getByRole('button', { name: 'Less emphasis on Networks' }).click();
  await expect(value).toHaveValue('1,9');
});

test('a full cycle of 20 subjects keeps its nodes apart on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  // All in one visit to the manager: reopening it for each would outlast the test's time.
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('combobox', { name: /Add subject/ });
  for (let i = 1; i <= 20; i++) {
    await search.fill(`Materia ${i}`);
    await search.press('Enter');
    await expect(dialog.getByRole('textbox', { name: `Name of Materia ${i}`, exact: true })).toBeVisible();
  }
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  await expect(nodes(page)).toHaveCount(20);
  await page.waitForTimeout(600); // the nodes glide into place
  const boxes = await nodes(page).evaluateAll((all) => all.map((n) => n.getBoundingClientRect().toJSON()));
  for (const [i, a] of boxes.entries()) {
    const b = boxes[(i + 1) % boxes.length];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.width / 2 + b.width / 2);
  }
  await expect(page.getByRole('list', { name: 'Cycle legend' }).getByRole('button')).toHaveCount(20);
});
