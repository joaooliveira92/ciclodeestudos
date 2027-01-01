import { expect, open, test } from './helpers';

test('a right click on the weekly availability offers actions for the day and the week', async ({ page }) => {
  await open(page);
  const panel = page.getByRole('region', { name: 'Disponibilidade semanal' });
  const field = (day: string) => panel.getByRole('textbox', { name: `Horas líq. de ${day}` });
  await field('Segunda').fill('3');
  await field('Segunda').press('Enter');

  await panel.getByText('Seg', { exact: true }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Copiar para todos os dias' }).click();
  await expect(field('Domingo')).toHaveValue('3');

  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(field('Domingo')).not.toHaveValue('3');
  await expect(field('Segunda')).toHaveValue('3');

  // Away from the days, only what concerns the week.
  await panel.getByRole('heading').click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: 'Dia de descanso' })).toBeHidden();
  await page.getByRole('menuitem', { name: 'Zerar semana' }).click();
  await expect(field('Segunda')).toHaveValue('0');

  await panel.getByRole('heading').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Abrir calendário' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('the button has the same actions, and the keys beside them work', async ({ page }) => {
  await open(page);
  const panel = page.getByRole('region', { name: 'Disponibilidade semanal' });
  const field = (day: string) => panel.getByRole('textbox', { name: `Horas líq. de ${day}` });
  const button = panel.getByRole('button', { name: 'Ações da disponibilidade' });

  await field('Segunda').fill('8');
  await field('Segunda').press('Enter');

  // Inside the menu: 1 opens Segunda's submenu, t copies it to every day.
  await button.click();
  await expect(page.getByRole('menuitem', { name: 'Segunda' })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('menuitem', { name: 'Copiar para todos os dias' })).toBeVisible();
  await page.keyboard.press('t');
  await expect(field('Domingo')).toHaveValue('8');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await panel.getByText('Ter', { exact: true }).click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('0');
  await expect(field('Terça')).toHaveValue('0');

  // On the page, without the menu.
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('z');
  await page.keyboard.press('s');
  await expect(field('Domingo')).toHaveValue('0');

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('c');
  await expect(page.getByRole('dialog')).toBeVisible();
});
