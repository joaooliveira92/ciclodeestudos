import { addSubject, expect, open, test } from './helpers';

test('a subject keeps the colour chosen for it', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await page.getByRole('button', { name: 'Manage subjects' }).click();
  const dialog = page.getByRole('dialog');
  const trigger = dialog.getByRole('button', { name: 'Colour of Notarial Practice' });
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

test('subjects are reordered by keyboard and menu, and stay so', async ({ page }) => {
  await open(page, '#cycle');
  for (const name of ['Notarial Practice', 'Banks', 'Zootecnia']) await addSubject(page, name);
  const cycle = page.getByRole('region', { name: 'Your cycle' });
  const rows = cycle.locator('[data-row=subject]');
  const order = (names: string[]) => expect(rows).toContainText(names);

  await rows.filter({ hasText: 'Notarial Practice' }).focus();
  await page.keyboard.press('J');
  await order(['Banks', 'Notarial Practice', 'Zootecnia']);

  await cycle.getByRole('button', { name: 'Actions for Zootecnia' }).click();
  await page.getByRole('menuitem', { name: 'Move up' }).click();
  await order(['Banks', 'Zootecnia', 'Notarial Practice']);

  await page.reload();
  await order(['Banks', 'Zootecnia', 'Notarial Practice']);
});

test('subjects are reordered by dragging a row, and stay so', async ({ page }) => {
  await open(page, '#cycle');
  for (const name of ['Notarial Practice', 'Banks', 'Zootecnia']) await addSubject(page, name);
  const rows = page.getByRole('region', { name: 'Your cycle' }).locator('[data-row=subject]');
  const order = (names: string[]) => expect(rows).toContainText(names);
  const row = (name: string) => rows.filter({ hasText: name });

  // Down the list, grabbed by its name, which is a link: it moves the row and opens nothing.
  await row('Notarial Practice').getByRole('link', { name: 'Notarial Practice' }).dragTo(row('Zootecnia'));
  await order(['Banks', 'Zootecnia', 'Notarial Practice']);
  await expect(page).toHaveURL(/#cycle$/);

  await row('Notarial Practice').dragTo(row('Banks'));
  await order(['Notarial Practice', 'Banks', 'Zootecnia']);

  await page.reload();
  await order(['Notarial Practice', 'Banks', 'Zootecnia']);
});
