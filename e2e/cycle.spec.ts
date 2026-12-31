import { addSubject, expect, open, test } from './helpers';

test('each subject of the cycle has a preview, a weight popover and a menu of actions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  const cycle = page.getByRole('region', { name: 'Seu ciclo' });

  await cycle.getByRole('link', { name: 'Redes' }).hover();
  await expect(page.getByText('Nenhum assunto cadastrado ainda.')).toBeVisible();

  await cycle.getByRole('button', { name: /^Peso de Redes/ }).click();
  const weight = page.getByRole('textbox', { name: 'Valor da ênfase de Redes no ciclo' });
  await weight.fill('1,5');
  // Closing keeps what was typed.
  await page.mouse.click(5, 300);
  await expect(weight).toBeHidden();
  await expect(cycle.getByRole('button', { name: 'Peso de Redes: 1,5x' })).toBeVisible();

  await cycle.getByRole('button', { name: 'Ações de Redes' }).click();
  await page.getByRole('menuitem', { name: 'Ver questões' }).click();
  await expect(page).toHaveURL(/#questoes\/\d+$/);

  await page.goto('/#ciclo');
  await cycle.getByRole('button', { name: 'Ações de Redes' }).click();
  await page.getByRole('menuitem', { name: 'Iniciar cronômetro' }).click();
  await cycle.getByRole('button', { name: 'Ações de Redes' }).click();
  await expect(page.getByRole('menuitem', { name: 'Cronômetro em uso' })).toBeDisabled();
});

test('a click anywhere on the row opens the subject’s questions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await page.getByRole('region', { name: 'Seu ciclo' }).getByText('Registrar questões →').click({ force: true });
  await expect(page).toHaveURL(/#questoes\/\d+$/);
});

test('a right click on a row offers the same actions, emphasis and order', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Banco de Dados');
  const cycle = page.getByRole('region', { name: 'Seu ciclo' });
  const rows = cycle.locator('[data-row=cycle]');
  const openMenu = () => cycle.getByRole('link', { name: 'Redes' }).click({ button: 'right' });

  await openMenu();
  await expect(page.getByRole('menuitem', { name: 'Mover para cima' })).toBeDisabled();
  await page.getByRole('menuitem', { name: 'Mover para baixo' }).click();
  await expect(rows.first()).toContainText('Banco de Dados');

  await openMenu();
  await page.getByRole('menuitem', { name: /^Ênfase/ }).click();
  await page.getByRole('menuitemradio', { name: /^1,5x/ }).click();
  await expect(cycle.getByRole('button', { name: 'Peso de Redes: 1,5x' })).toBeVisible();
});

test('the keys beside the entries of a row’s menu work while it is open', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  const cycle = page.getByRole('region', { name: 'Seu ciclo' });
  const button = cycle.getByRole('button', { name: 'Ações de Redes' });

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByRole('menuitemradio').first()).toBeVisible();
  await page.keyboard.press('5');
  await expect(cycle.getByRole('button', { name: 'Peso de Redes: 1,5x' })).toBeVisible();

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('q');
  await expect(page).toHaveURL(/#questoes\/\d+$/);
});
