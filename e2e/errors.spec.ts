import { test as plain } from '@playwright/test';
import { addSubject, expect, open, test } from './helpers';

test('a delete can be undone, from inside the dialog it was made in', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await page.getByRole('button', { name: 'Gerenciar disciplinas' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Remover Redes' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Nome de Redes' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Desfazer' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Nome de Redes' })).toHaveValue('Redes');
});

test('removing what has history is confirmed above the open dialog', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await add.getByRole('textbox', { name: 'Data do estudo' }).fill('10/03/2020');
  await add.getByRole('button', { name: 'Adicionar' }).click();

  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Matérias e assuntos' }).click();
  const settings = page.getByRole('dialog', { name: 'Matérias e assuntos' });
  const remove = settings.getByRole('button', { name: 'Remover assunto Roteamento' });
  const question = page.getByRole('alertdialog', { name: 'Excluir assunto?' });
  await remove.click();
  // Esc answers the question only, and the dialog under it stays.
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(settings).toBeVisible();
  await remove.click();
  await question.getByRole('button', { name: 'Excluir' }).click();
  await expect(remove).toHaveCount(0);
  await settings.getByRole('button', { name: 'Desfazer' }).click();
  await expect(remove).toBeVisible();
});

// The database also logs the refusal, which the shared fixture would count as a failure.
plain('a refused write says why', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await page.getByRole('button', { name: 'Gerenciar disciplinas' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Remover Redes' }).click();
  // Until the row is gone, the search counts the name as taken.
  await expect(dialog.getByRole('textbox', { name: 'Nome de Redes' })).toHaveCount(0);
  // Takes the name back before undoing, so the database has to refuse.
  const search = dialog.getByRole('combobox', { name: /Adicionar disciplina/ }).first();
  await search.fill('Redes');
  await search.press('Enter');
  await expect(dialog.getByRole('textbox', { name: 'Nome de Redes' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Desfazer' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Já existe uma disciplina chamada “Redes”');
});

// Without the fixture too: this one breaks a request on purpose.
plain('a part missing after a deploy reloads the page once, then says so', async ({ page }) => {
  let loads = 0;
  page.on('load', () => loads++);
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  await page.route('**/assets/SubjectManager-*.js', (route) => route.fulfill({ status: 404, body: '' }));
  await open(page);

  const manage = page.getByRole('button', { name: 'Gerenciar disciplinas' });
  await manage.click();
  await expect.poll(() => loads).toBe(2);
  await expect(page.getByRole('status').filter({ hasText: 'Salvo no OPFS' })).toBeAttached();
  await manage.click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar esta parte');
  expect(loads).toBe(2);
});
