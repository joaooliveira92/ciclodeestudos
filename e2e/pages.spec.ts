import { addSubject, expect, open, test } from './helpers';

const PAGES = [
  ['', 'Ciclo Pré'],
  ['#questoes', 'Controle de Questões'],
  ['#execucao', 'Retomada e avanço'],
  ['#registro', 'Controle de onde parei'],
  ['#estatisticas', 'Estatísticas'],
  ['#perfil', 'Perfil do aluno'],
];

for (const [hash, title] of PAGES) {
  test(`${title} opens from its address`, async ({ page }) => {
    await open(page, hash);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  });
}

test('a subject and a topic are still there after a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Matéria de teste');

  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Assunto de teste');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByRole('button', { name: 'Assunto de teste', exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Salvo no OPFS' })).toBeAttached();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Assunto de teste', exact: true })).toBeVisible();
});

test('the theme choice survives a reload', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ativar tema claro' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass('light');
});
