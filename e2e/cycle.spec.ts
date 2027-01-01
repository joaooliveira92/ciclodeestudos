import { addSubject, expect, open, test } from './helpers';

test('each subject of the cycle has a preview, a weight popover and a menu of actions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  const cycle = page.getByRole('region', { name: 'Your cycle' });

  await cycle.getByRole('link', { name: 'Notarial Practice' }).hover();
  await expect(page.getByText('No topics registered yet.')).toBeVisible();

  // A weight is shown once it is not the normal one.
  await expect(cycle.getByRole('button', { name: /^Weight of Notarial Practice/ })).toHaveCount(0);
  await cycle.getByRole('button', { name: 'Actions for Notarial Practice' }).click();
  await page.getByRole('menuitem', { name: /^Emphasis/ }).click();
  await page.getByRole('menuitemradio', { name: /^1\.2x/ }).click();
  await cycle.getByRole('button', { name: /^Weight of Notarial Practice/ }).click();
  const weight = page.getByRole('textbox', { name: 'Emphasis value of Notarial Practice in the cycle' });
  await weight.fill('1.5');
  // Closing keeps what was typed.
  await page.mouse.click(5, 300);
  await expect(weight).toBeHidden();
  await expect(cycle.getByRole('button', { name: 'Weight of Notarial Practice: 1.5x' })).toBeVisible();

  await cycle.getByRole('button', { name: 'Actions for Notarial Practice' }).click();
  await page.getByRole('menuitem', { name: 'See questions' }).click();
  await expect(page).toHaveURL(/#questions\/\d+$/);

  await page.goto('/#cycle');
  await cycle.getByRole('button', { name: 'Actions for Notarial Practice' }).click();
  await page.getByRole('menuitem', { name: 'Start timer' }).click();
  await cycle.getByRole('button', { name: 'Actions for Notarial Practice' }).click();
  await expect(page.getByRole('menuitem', { name: 'Timer in use' })).toBeDisabled();
});

test('a click anywhere on the row opens the subject’s questions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await page.getByRole('region', { name: 'Your cycle' }).locator('[data-row=subject]').click();
  await expect(page).toHaveURL(/#questions\/\d+$/);
});

test('a right click on a row offers the same actions, emphasis and order', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await addSubject(page, 'Databases');
  const cycle = page.getByRole('region', { name: 'Your cycle' });
  const rows = cycle.locator('[data-row=subject]');
  const openMenu = () => cycle.getByRole('link', { name: 'Notarial Practice' }).click({ button: 'right' });

  await openMenu();
  await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
  await page.getByRole('menuitem', { name: 'Move down' }).click();
  await expect(rows.first()).toContainText('Databases');

  await openMenu();
  await page.getByRole('menuitem', { name: /^Emphasis/ }).click();
  await page.getByRole('menuitemradio', { name: /^1\.5x/ }).click();
  await expect(cycle.getByRole('button', { name: 'Weight of Notarial Practice: 1.5x' })).toBeVisible();
});

test('the keys beside the entries of a row’s menu work while it is open', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Notarial Practice');
  const cycle = page.getByRole('region', { name: 'Your cycle' });
  const button = cycle.getByRole('button', { name: 'Actions for Notarial Practice' });

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByRole('menuitemradio').first()).toBeVisible();
  await page.keyboard.press('5');
  await expect(cycle.getByRole('button', { name: 'Weight of Notarial Practice: 1.5x' })).toBeVisible();
  // The menus are still leaving for a moment; opening the next one over them would show two.
  await expect(page.getByRole('menu')).toHaveCount(0);

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('q');
  await expect(page).toHaveURL(/#questions\/\d+$/);
});

test('long blocks are not flagged, and short ones are warned once with a fix', async ({ page }) => {
  await open(page);
  // 20 h a week make a 400 min cycle: one long block, which the today page splits.
  // No day takes more than 8 of them before the notice is out.
  for (const [day, hours] of [['Monday', '8'], ['Tuesday', '8'], ['Wednesday', '4']]) {
    await page.getByRole('textbox', { name: `Net hours on ${day}` }).fill(hours);
    await page.keyboard.press('Tab');
  }
  await addSubject(page, 'Notarial Practice');
  const result = page.getByRole('region', { name: 'Your cycle' });
  await expect(result.getByText(/Blocks under/)).toBeHidden();

  await page.getByRole('navigation', { name: 'Study Cycle pages' }).getByRole('link', { name: 'Cycle length' }).click();
  const count = page.getByRole('region', { name: 'Cycle length' }).getByLabel('Number of subjects in the cycle');
  await count.fill('10');
  await count.press('Tab');
  await expect(page.getByText(/Blocks under/)).toHaveCount(1);
  await expect(result.getByText('Blocks under 50 min. Raise your availability to 25 h a week or keep up to 8 subjects in the cycle.')).toBeVisible();

  await result.getByRole('button', { name: 'Set 25 h a week' }).click();
  await expect(result.getByText(/Blocks under/)).toBeHidden();
  await page.getByRole('navigation', { name: 'Study Cycle pages' }).getByRole('link', { name: 'Weekly availability' }).click();
  // Wednesday is filled to the day’s 8 hours first, so the hour left over goes to rest days.
  await expect(page.getByRole('textbox', { name: 'Net hours on Wednesday' })).toHaveValue('8');
  await expect(page.getByRole('textbox', { name: 'Net hours on Thursday' })).toHaveValue('0.5');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('textbox', { name: 'Net hours on Wednesday' })).toHaveValue('4');
});
