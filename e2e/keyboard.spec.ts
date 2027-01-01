import { addSubject, expect, open, test } from './helpers';

test('? toggles the shortcuts panel, but is only text in a field', async ({ page }) => {
  await open(page);
  const panel = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await page.keyboard.press('Shift+?');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Shift+?');
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  const hours = page.getByRole('textbox', { name: 'Net hours on Monday' });
  await hours.focus();
  await page.keyboard.press('Shift+?');
  await expect(panel).toBeHidden();
});

test('pages, subjects and topics without the mouse', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await addSubject(page, 'Banks');
  await page.locator('body').click({ position: { x: 5, y: 300 } });

  // J moves the selected subject down, + raises its emphasis.
  await page.keyboard.press('j');
  const node = page.locator('[data-subject-node="Networks"]');
  await expect(node).toBeFocused();
  await page.keyboard.press('J');
  await expect(node).toHaveAccessibleName(/position 2 of 2/);
  // The node keeps the keys after moving.
  await expect(node).toBeFocused();
  await page.keyboard.press('+');
  await expect(node).toHaveAccessibleName(/emphasis 1.1/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Networks' })).toBeVisible();
  // The first Esc may only dismiss the tooltip of the button the popover focuses.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 500 });
  }).toPass();

  await page.keyboard.press('g');
  await expect(page.getByRole('status').filter({ hasText: 'Question Tracker' })).toBeVisible();
  await page.keyboard.press('q');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Question Tracker');

  await expect(page.getByRole('button', { name: 'New topic' })).toBeVisible();
  await page.keyboard.press('}');
  // The subject's chip is pressed once the page has followed the address.
  await expect(page.getByRole('button', { name: /^Banks/, pressed: true })).toBeVisible();
  await page.keyboard.press('o');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();

  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('j');
  await expect(page.locator('[data-row=topic]')).toBeFocused();
  await expect(page.getByRole('tooltip')).toContainText('Delete the topic');
  await page.keyboard.press('p');
  await expect(page.getByRole('button', { name: /priority$/ }).first()).toBeVisible();
  await page.keyboard.press('r');
  await expect(page.getByRole('dialog', { name: /of Routing$/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox', { name: 'Filter by topic' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('searchbox', { name: 'Filter by topic' })).not.toBeFocused();
  await page.keyboard.press('j');
  await page.keyboard.press('d');
  await page.keyboard.press('d');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No topics yet')).toBeVisible();
});

test('f labels the controls, and hovering one shows its keys', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Switch to light theme' }).or(page.getByRole('button', { name: 'Switch to dark theme' })).hover();
  await expect(page.getByRole('tooltip')).toContainText('Switch light and dark theme');

  await page.mouse.move(5, 300);
  await page.keyboard.press('f');
  const link = await page.getByRole('link', { name: 'Question Tracker' }).first().boundingBox();
  const label = await page.locator('.hint').evaluateAll(
    (hints, at) => hints.find((h) => Math.abs(h.getBoundingClientRect().left - at.x) < 2 && Math.abs(h.getBoundingClientRect().top - at.y) < 2)?.textContent,
    link!,
  );
  await page.keyboard.type(label!);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Question Tracker');
});

test('the settings commands open their section, or run its action', async ({ page }) => {
  await open(page);
  await page.keyboard.press(',');
  await page.keyboard.press('m');
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect(dialog.getByRole('heading', { name: 'Accuracy target' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  await page.keyboard.press(',');
  const download = page.waitForEvent('download');
  await page.keyboard.press('e');
  await download;
});

test('the keys beside the entries of a topic’s menu work while it is open', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Networks');
  await page.goto('/#questions');
  await page.getByRole('button', { name: 'New topic' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  const button = page.getByRole('button', { name: 'Actions for Routing' });

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByRole('menuitemradio', { name: /^High/ })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('button', { name: 'High priority' })).toBeVisible();

  await expect(page.getByRole('menu')).toHaveCount(0);
  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('d');
  await page.keyboard.press('d');
  await expect(page.getByRole('alertdialog')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true });

  test('no key hints, not even for a visibly focused control or in menus', async ({ page }) => {
    await open(page);
    await addSubject(page, 'Networks');
    // A hardware keyboard, Esc or a text field before it gives a control visible focus on a phone too.
    // The top bar is always on screen: a scroll to the control would hide the tip by itself.
    const theme = page.locator('[data-cmd=theme]');
    await page.keyboard.press('Tab');
    await theme.focus();
    await expect(theme).toBeFocused();
    expect(await theme.evaluate((button) => button.matches(':focus-visible'))).toBe(true);
    await expect(page.getByRole('tooltip')).toHaveCount(0);

    await page.goto('/#questions');
    await page.getByRole('button', { name: 'New topic' }).tap();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Topic' }).fill('Routing');
    await dialog.getByRole('button', { name: 'Add' }).tap();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Actions for Routing' }).tap();
    const hint = page.getByRole('menu').locator('[data-menu-cmd] .num[aria-hidden]').first();
    await expect(hint).toBeAttached();
    await expect(hint).toBeHidden();
  });
});

test('keyboard focus shows a control’s keys', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await page.locator('[data-cmd=theme]').focus();
  await expect(page.getByRole('tooltip')).toContainText('Switch light and dark theme');
});
