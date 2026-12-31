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
