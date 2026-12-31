import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, test } from './helpers';

async function register(page: Page, title: string, total: string, correct: string, subject?: [string, string, string]) {
  await page.getByRole('button', { name: 'Registrar simulado' }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar simulado' });
  await dialog.getByRole('textbox', { name: 'Título' }).fill(title);
  await dialog.getByRole('textbox', { name: 'Exercícios feitos' }).fill(total);
  await dialog.getByRole('textbox', { name: 'Acertos', exact: true }).fill(correct);
  if (subject) {
    await dialog.getByRole('button', { name: 'Adicionar disciplina' }).click();
    await choose(dialog.getByRole('combobox', { name: 'Disciplina' }), subject[0]);
    await dialog.getByRole('textbox', { name: 'Feitos na linha 1' }).fill(subject[1]);
    await dialog.getByRole('textbox', { name: 'Acertos na linha 1' }).fill(subject[2]);
  }
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

test('mock exams are registered, compared, counted by subject, deleted and brought back', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#simulados');
  await expect(page.getByText('Nenhum simulado ainda')).toBeVisible();

  await register(page, 'Primeiro', '50', '30', ['Redes', '20', '15']);
  await register(page, 'Segundo', '50', '40');
  const list = page.locator('[data-mocks] > li');
  await expect(list).toHaveText([/Segundo.*80,0%.*\+20 pts que o anterior/, /Primeiro.*60,0%/]);
  await expect(page.getByRole('region', { name: 'Evolução' }).locator('svg.recharts-surface')).toContainText('80%');

  await open(page, '#estatisticas');
  await expect(page.locator('[data-areas]').getByRole('row', { name: /Redes/ })).toContainText('75,0%');

  await open(page, '#simulados');
  await page.getByRole('button', { name: 'Excluir Primeiro' }).click();
  await expect(list).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(list).toHaveCount(2);
  await page.reload();
  await list.nth(1).getByText('Por disciplina').click();
  await expect(list.nth(1)).toContainText('15 de 20');
});
