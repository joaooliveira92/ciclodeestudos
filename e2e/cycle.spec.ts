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
  // The menus are still leaving for a moment; opening the next one over them would show two.
  await expect(page.getByRole('menu')).toHaveCount(0);

  await button.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('q');
  await expect(page).toHaveURL(/#questoes\/\d+$/);
});

test('a right click on a subject of the circle offers its actions', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Banco de Dados');
  const circle = page.getByRole('region', { name: 'Disciplinas e ênfase' });
  const node = circle.getByRole('button', { name: /^Redes, posição/ });
  const openMenu = () => node.click({ button: 'right' });

  await openMenu();
  await page.getByRole('menuitem', { name: 'Estudar depois' }).click();
  await expect(node).toHaveAccessibleName(/posição 2 de 2/);

  await openMenu();
  await page.getByRole('menuitem', { name: 'Ajustar ênfase' }).click();
  const value = page.getByRole('textbox', { name: 'Valor da ênfase de Redes', exact: true });
  await expect(value).toBeVisible();
  await value.fill('1,5');
  await value.press('Enter');
  await expect(node).toHaveAccessibleName(/ênfase 1,5/);
  await page.keyboard.press('Escape');
  await expect(value).toBeHidden();

  // The keyboard reaches it too.
  await node.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: 'Remover' }).click();
  await expect(node).toHaveCount(0);
});

test('the keys beside the entries of the circle’s menu work while it is open', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Banco de Dados');
  const circle = page.getByRole('region', { name: 'Disciplinas e ênfase' });
  const node = circle.getByRole('button', { name: /^Redes, posição/ });

  await node.click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Shift+J');
  await expect(node).toHaveAccessibleName(/posição 2 de 2/);

  await expect(page.getByRole('menu')).toHaveCount(0);
  await node.click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('d');
  await page.keyboard.press('d');
  await expect(node).toHaveCount(0);
});

test('long blocks are not flagged, and short ones are warned once with a fix', async ({ page }) => {
  await open(page);
  // 20 h a week make a 400 min cycle: one long block, which `Hoje` splits.
  await page.getByRole('textbox', { name: 'Horas líq. de Segunda' }).fill('20');
  await page.keyboard.press('Tab');
  await addSubject(page, 'Redes');
  const summary = page.getByRole('region', { name: 'Duração do Ciclo' });
  await expect(summary.getByText(/Blocos abaixo de/)).toBeHidden();

  const count = summary.getByLabel('Qtde de disciplinas do Ciclo');
  await count.fill('10');
  await count.press('Tab');
  await expect(page.getByText(/Blocos abaixo de/)).toHaveCount(1);
  await expect(summary.getByText('Blocos abaixo de 50 min. Aumente a disponibilidade para 25 h por semana ou deixe até 8 disciplinas no ciclo.')).toBeVisible();
});
