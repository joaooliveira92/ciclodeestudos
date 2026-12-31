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
