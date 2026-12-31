import { addSubject, choose, expect, open, openRound, pickDate, roundButton, test } from './helpers';

/** A write sends back only what it changed, so each kind of change has to reach the screen. */
test('results, edits and deletions show without a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');

  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  // Typed into the pass's popover: nothing is stored until the focus leaves the pair.
  await openRound(page, 'Estudo de Roteamento');
  const total = page.getByRole('textbox', { name: 'Estudo de Roteamento: questões feitas' });
  const correct = page.getByRole('textbox', { name: 'Estudo de Roteamento: acertos' });
  await total.fill('20');
  await total.press('Tab');
  await expect(correct).toBeFocused();
  await expect(page.getByRole('alert')).toBeHidden();
  await correct.fill('25');
  await correct.press('Enter');
  await expect(page.getByRole('alert')).toContainText('não podem passar do total');
  await correct.fill('15');
  // Closing the popover by clicking away saves too.
  await page.mouse.click(5, 300);
  await expect(correct).toBeHidden();
  await expect(roundButton(page, 'Estudo de Roteamento')).toContainText('75,0%');
  await expect(page.locator('[data-summary]')).toContainText('75,00%');

  // Deleting the subject reaches the ledger through the database's foreign key.
  await open(page);
  await page.getByRole('button', { name: 'Gerenciar disciplinas' }).click();
  await dialog.getByRole('button', { name: 'Remover Redes' }).click();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('link', { name: 'Controle de Questões' }).click();
  await expect(page.getByRole('cell').getByText('Sem disciplina')).toBeVisible();

  await page.getByRole('button', { name: 'Ações de Roteamento' }).click();
  await page.getByRole('menuitem', { name: 'Excluir' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('button', { name: 'Roteamento', exact: true })).toBeHidden();
});

test('a custom period is picked on the calendar', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  await open(page, '#estatisticas');
  await choose(page.getByRole('combobox', { name: 'Período' }), 'Escolher datas');
  await pickDate(page, 'De', '02/01/2020');
  await expect(page.getByText(/dias com questões/)).toContainText('02/01/2020 a ');
});

test('the scorecard pops when a result first reaches the target, and not for a saved one', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  const popover = await openRound(page, 'Estudo de Roteamento');
  const total = popover.getByRole('textbox', { name: 'Estudo de Roteamento: questões feitas' });
  const correct = popover.getByRole('textbox', { name: 'Estudo de Roteamento: acertos' });
  const pop = popover.locator('.ring-pop');
  await total.fill('20');
  await correct.fill('10');
  await expect(pop).toHaveCount(0);
  await correct.fill('19');
  await expect(pop).toHaveCount(1);
  // Going below the target and back does not take the class off, so nothing replays.
  await correct.fill('10');
  await expect(pop).toHaveCount(1);
  await correct.fill('19');
  await correct.press('Enter');
  await expect(popover).toBeHidden();

  await openRound(page, 'Estudo de Roteamento');
  await expect(popover).toContainText('Meta batida');
  await expect(pop).toHaveCount(0);
});
