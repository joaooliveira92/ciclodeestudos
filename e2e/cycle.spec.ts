import { addSubject, expect, open, test } from './helpers';

test('each subject of the cycle has a preview, a weight popover and a menu of actions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  const cycle = page.getByRole('region', { name: 'Your cycle' });

  await cycle.getByRole('link', { name: 'Networks' }).hover();
  await expect(page.getByText('No topics registered yet.')).toBeVisible();

  await cycle.getByRole('button', { name: /^Weight of Networks/ }).click();
  const weight = page.getByRole('textbox', { name: 'Emphasis value of Networks in the cycle' });
  await weight.fill('1.5');
  // Closing keeps what was typed.
  await page.mouse.click(5, 300);
  await expect(weight).toBeHidden();
  await expect(cycle.getByRole('button', { name: 'Weight of Networks: 1.5x' })).toBeVisible();

  await cycle.getByRole('button', { name: 'Actions for Networks' }).click();
  await page.getByRole('menuitem', { name: 'See questions' }).click();
  await expect(page).toHaveURL(/#questions\/\d+$/);

  await page.goto('/#cycle');
  await cycle.getByRole('button', { name: 'Actions for Networks' }).click();
  await page.getByRole('menuitem', { name: 'Start timer' }).click();
  await cycle.getByRole('button', { name: 'Actions for Networks' }).click();
  await expect(page.getByRole('menuitem', { name: 'Timer in use' })).toBeDisabled();
});

test('a click anywhere on the row opens the subject’s questions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await page.getByRole('region', { name: 'Your cycle' }).getByText('Record questions →').click({ force: true });
  await expect(page).toHaveURL(/#questions\/\d+$/);
});

test('a right click on a row offers the same actions, emphasis and order', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await addSubject(page, 'Databases');
  const cycle = page.getByRole('region', { name: 'Your cycle' });
  const rows = cycle.locator('[data-row=cycle]');
  const openMenu = () => cycle.getByRole('link', { name: 'Networks' }).click({ button: 'right' });

  await openMenu();
  await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
  await page.getByRole('menuitem', { name: 'Move down' }).click();
  await expect(rows.first()).toContainText('Databases');

  await openMenu();
  await page.getByRole('menuitem', { name: /^Emphasis/ }).click();
  await page.getByRole('menuitemradio', { name: /^1\.5x/ }).click();
  await expect(cycle.getByRole('button', { name: 'Weight of Networks: 1.5x' })).toBeVisible();
});

test('the keys beside the entries of a row’s menu work while it is open', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  const cycle = page.getByRole('region', { name: 'Your cycle' });
  const button = cycle.getByRole('button', { name: 'Actions for Networks' });

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByRole('menuitemradio').first()).toBeVisible();
  await page.keyboard.press('5');
  await expect(cycle.getByRole('button', { name: 'Weight of Networks: 1.5x' })).toBeVisible();
  // The menus are still leaving for a moment; opening the next one over them would show two.
  await expect(page.getByRole('menu')).toHaveCount(0);

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('q');
  await expect(page).toHaveURL(/#questions\/\d+$/);
});

test('a right click on a subject of the circle offers its actions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await addSubject(page, 'Databases');
  const circle = page.getByRole('region', { name: 'Subjects and emphasis' });
  const node = circle.getByRole('button', { name: /^Networks, position/ });
  const openMenu = () => node.click({ button: 'right' });

  await openMenu();
  await page.getByRole('menuitem', { name: 'Study later' }).click();
  await expect(node).toHaveAccessibleName(/position 2 of 2/);

  await openMenu();
  await page.getByRole('menuitem', { name: 'Adjust emphasis' }).click();
  const value = page.getByRole('textbox', { name: 'Emphasis value of Networks', exact: true });
  await expect(value).toBeVisible();
  await value.fill('1.5');
  await value.press('Enter');
  await expect(node).toHaveAccessibleName(/emphasis 1.5/);
  await page.keyboard.press('Escape');
  await expect(value).toBeHidden();

  // The keyboard reaches it too.
  await node.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: 'Remove' }).click();
  await expect(node).toHaveCount(0);
});

test('the keys beside the entries of the circle’s menu work while it is open', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await addSubject(page, 'Databases');
  const circle = page.getByRole('region', { name: 'Subjects and emphasis' });
  const node = circle.getByRole('button', { name: /^Networks, position/ });

  await node.click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Shift+J');
  await expect(node).toHaveAccessibleName(/position 2 of 2/);

  await expect(page.getByRole('menu')).toHaveCount(0);
  await node.click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('d');
  await page.keyboard.press('d');
  await expect(node).toHaveCount(0);
});

test('long blocks are not flagged, and short ones are warned once with a fix', async ({ page }) => {
  await open(page);
  // 20 h a week make a 400 min cycle: one long block, which the today page splits.
  await page.getByRole('textbox', { name: 'Net hours on Monday' }).fill('20');
  await page.keyboard.press('Tab');
  await addSubject(page, 'Networks');
  const summary = page.getByRole('region', { name: 'Cycle length' });
  await expect(summary.getByText(/Blocks under/)).toBeHidden();

  const count = summary.getByLabel('Number of subjects in the cycle');
  await count.fill('10');
  await count.press('Tab');
  await expect(page.getByText(/Blocks under/)).toHaveCount(1);
  await expect(summary.getByText('Blocks under 50 min. Raise your availability to 25 h a week or keep up to 8 subjects in the cycle.')).toBeVisible();
});
