import { addSubject, dateButton, expect, open, openRound, pickDate, roundButton, test } from './helpers';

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
  await pickDate(page, 'Data do estudo', '10/03/2020');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();

  const cell = await openRound(page, 'R1 de Roteamento');
  const date = dateButton(page, 'R1 de Roteamento: data');
  await expect(date).toContainText('11/03/2020');
  await pickDate(page, 'R1 de Roteamento: data', '01/01/2020');
  await expect(cell.getByRole('alert')).toContainText('Datas fora de ordem');
  await expect(date).toContainText('11/03/2020');

  // A result is dated today, and once done the date cannot be in the future.
  const total = page.getByRole('textbox', { name: 'R1 de Roteamento: questões feitas' });
  const correct = page.getByRole('textbox', { name: 'R1 de Roteamento: acertos' });
  await total.fill('10');
  await correct.fill('9');
  await correct.press('Enter');
  await expect(roundButton(page, 'R1 de Roteamento')).toContainText('90,0%');
  await openRound(page, 'R1 de Roteamento');
  const nextYear = new Date().getFullYear() + 1;
  await pickDate(page, 'R1 de Roteamento: data', `01/01/${nextYear}`);
  await expect(cell.getByRole('alert')).toContainText('a data não pode ser futura');

  // Erasing the result hands the review back to the schedule.
  await total.fill('');
  await correct.fill('');
  await correct.press('Enter');
  await expect(roundButton(page, 'R1 de Roteamento')).toHaveAccessibleName(/11\/03\/2020/);

  // Esc discards what was typed, a refused value included.
  await openRound(page, 'R1 de Roteamento');
  await total.fill('5');
  await total.press('Escape');
  await expect(cell).toBeHidden();
  await openRound(page, 'R1 de Roteamento');
  await expect(total).toHaveValue('');
});
