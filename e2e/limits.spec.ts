import { addSubject, expect, open, test } from './helpers';

test('a day stops at 24 hours', async ({ page }) => {
  await open(page);
  const monday = page.getByRole('textbox', { name: 'Horas líq. de Segunda' });
  await monday.fill('100');
  await monday.press('Enter');
  await expect(monday).toHaveValue('24');
});

test('a name already in use is refused, with a reason', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Bancos');
  await page.getByRole('button', { name: 'Gerenciar disciplinas' }).click();
  const dialog = page.getByRole('dialog');
  const name = dialog.getByRole('textbox', { name: 'Nome de Bancos' });
  await name.fill('redes');
  await name.press('Enter');
  await expect(dialog.getByRole('status')).toContainText('Já existe uma disciplina chamada “redes”');
  await expect(name).toHaveValue('Bancos');
});

test('a future or out of order date is refused, with a reason', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await dialog.getByRole('textbox', { name: 'Data do estudo' }).fill('10/03/2020');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  await page.getByRole('button', { name: 'R1 de Roteamento: registrar' }).click();
  const date = dialog.getByRole('textbox', { name: 'Data da revisão' });
  await dialog.getByRole('textbox', { name: 'Questões feitas' }).fill('10');
  await dialog.getByRole('textbox', { name: 'Acertos' }).fill('9');
  await date.fill('01/01/2999');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByRole('alert')).toContainText('a data não pode ser futura');
  await date.fill('01/01/2020');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Datas fora de ordem');

  // Left empty, the review takes its scheduled date, which has long arrived.
  await date.fill('');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'R1 de Roteamento: registrar' })).toContainText('11/03/2020');
});
