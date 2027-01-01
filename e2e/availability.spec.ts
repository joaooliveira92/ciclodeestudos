import { expect, open, test } from './helpers';

test('a right click on the weekly availability offers actions for the day and the week', async ({ page }) => {
  await open(page);
  const panel = page.getByRole('region', { name: 'Weekly availability' });
  const field = (day: string) => panel.getByRole('textbox', { name: `Net hours on ${day}` });
  await field('Monday').fill('3');
  await field('Monday').press('Enter');

  await panel.getByText('Mon', { exact: true }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Copy to every day' }).click();
  await expect(field('Sunday')).toHaveValue('3');

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(field('Sunday')).not.toHaveValue('3');
  await expect(field('Monday')).toHaveValue('3');

  // Away from the days, only what concerns the week.
  await panel.getByRole('heading').click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Rest day' })).toBeHidden();
  await page.getByRole('menuitem', { name: 'Clear the week' }).click();
  await expect(field('Monday')).toHaveValue('0');

  await panel.getByRole('heading').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Open calendar' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the button has the same actions, and the keys beside them work', async ({ page }) => {
  await open(page);
  const panel = page.getByRole('region', { name: 'Weekly availability' });
  const field = (day: string) => panel.getByRole('textbox', { name: `Net hours on ${day}` });
  const button = panel.getByRole('button', { name: 'Availability actions' });

  await field('Monday').fill('8');
  await field('Monday').press('Enter');

  // Inside the menu: 1 opens Monday's submenu, t copies it to every day.
  await button.click();
  await expect(page.getByRole('menuitem', { name: 'Monday' })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('menuitem', { name: 'Copy to every day' })).toBeVisible();
  await page.keyboard.press('t');
  await expect(field('Sunday')).toHaveValue('8');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await panel.getByText('Tue', { exact: true }).click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('0');
  await expect(field('Tuesday')).toHaveValue('0');
  // It is still leaving for a moment; the next menu opened over it would show two.
  await expect(page.getByRole('menu')).toHaveCount(0);

  // On the page, without the menu.
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('z');
  await page.keyboard.press('s');
  await expect(field('Sunday')).toHaveValue('0');

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('c');
  await expect(page.getByRole('dialog')).toBeVisible();
});
