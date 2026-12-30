import { addSubject, expect, open, test } from './helpers';

/** A write sends back only what it changed, so each kind of change has to reach the screen. */
test('results, edits and deletions show without a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');

  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  await page.getByRole('button', { name: 'Estudo de Roteamento: registrar' }).click();
  await dialog.getByRole('textbox', { name: 'Questões feitas' }).fill('20');
  await dialog.getByRole('textbox', { name: 'Acertos' }).fill('15');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('[data-summary]')).toContainText('75,00%');

  // Deleting the subject reaches the ledger through the database's foreign key.
  await open(page);
  await page.getByRole('button', { name: 'Gerenciar disciplinas' }).click();
  await dialog.getByRole('button', { name: 'Remover Redes' }).click();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('link', { name: 'Controle de Questões' }).click();
  await expect(page.getByRole('cell', { name: 'Sem disciplina' })).toBeVisible();

  await page.getByRole('button', { name: 'Ações de Roteamento' }).click();
  await page.getByRole('menuitem', { name: 'Excluir' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('button', { name: 'Roteamento', exact: true })).toBeHidden();
});

test('typing a year into a custom period does not pass through ancient dates', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  await open(page, '#estatisticas');
  await page.getByRole('combobox', { name: 'Período' }).selectOption('custom');
  const from = page.getByLabel('De', { exact: true });
  const before = await from.inputValue();
  await from.focus();
  // Month and day are kept; only the year is typed, one digit at a time.
  await from.press('Tab');
  await from.press('Tab');
  await from.pressSequentially('2020');
  await expect(from).toHaveValue(`2020${before.slice(4)}`);
  await expect(page.getByText(/dias com questões/)).toContainText('/2020 a ');
});
