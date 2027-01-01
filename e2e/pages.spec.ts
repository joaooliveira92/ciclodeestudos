import { addSubject, expect, open, test } from './helpers';

const PAGES = [
  ['', 'Ciclo Pré'],
  ['#questoes', 'Controle de Questões'],
  ['#execucao', 'Retomada e avanço'],
  ['#atividades', 'Atividades'],
  ['#historico', 'Histórico de atividades'],
  ['#nova-atividade', 'Registrar atividade'],
  ['#acompanhamento', 'Acompanhamento'],
  ['#anual', 'Visão anual'],
  ['#estatisticas', 'Estatísticas'],
  ['#simulados', 'Simulados'],
];

for (const [hash, title] of PAGES) {
  test(`${title} opens from its address`, async ({ page }) => {
    await open(page, hash);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  });
}

test('the removed progress screens have no link, shortcut or page', async ({ page }) => {
  await open(page, '#execucao');
  await expect(page.getByRole('region', { name: 'Onde continuar' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Avanço por disciplina' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Onde parei' })).toHaveCount(0);

  await page.keyboard.press('g');
  await page.keyboard.press('o');
  await expect(page).toHaveURL(/#execucao$/);

  // An old bookmark opens the app's fallback page.
  await open(page, '#registro');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ciclo Pré');
});

test('a subject and a topic are still there after a reload', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Disciplina de teste');

  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Assunto de teste');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByRole('button', { name: 'Assunto de teste', exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeAttached();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Assunto de teste', exact: true })).toBeVisible();
});

test('the theme choice survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  await page.getByRole('button', { name: 'Ativar tema claro' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass('light');
});

test('a second tab cannot edit until the first is closed', async ({ page, context, failures }) => {
  const first = await context.newPage();
  await open(first);

  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('O app está aberto em outra aba');
  await expect(page.getByRole('button', { name: 'Gerenciar disciplinas' })).toBeHidden();
  // The SQLite library logs the refused lock as an error. Nothing else may have failed.
  // Each engine words it its own way; Firefox logs only the library's prefix.
  expect(failures.filter((f) => !/NoModificationAllowedError|InvalidStateError|opfs-sahpool/.test(f))).toEqual([]);
  failures.length = 0;

  await first.close();
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeAttached();
});

test('the cycle has times before a number of subjects is typed, and a way down to it on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await addSubject(page, 'Redes');
  // The pointer is left over a menu that opens on hover.
  await page.reload();
  await open(page, '#ciclo');
  const cycle = page.getByRole('region', { name: 'Seu ciclo' });
  await expect(cycle.getByRole('listitem')).toContainText(/\d+ min/);
  await expect(page.getByText('Acompanhando as disciplinas cadastradas')).toBeVisible();
  await page.getByRole('button', { name: 'Ver seu ciclo' }).click();
  await expect(page.getByRole('heading', { name: 'Seu ciclo' })).toBeInViewport();
});

// The page's code arrives after the address opens, so wait for what it draws.
test('Acompanhamento with no time recorded shows its empty state', async ({ page }) => {
  await open(page, '#acompanhamento');
  await expect(page.getByText('Sem tempo registrado')).toBeVisible();
});
