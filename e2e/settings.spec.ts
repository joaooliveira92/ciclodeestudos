import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, pickDate, roundButton, test } from './helpers';

async function openSubjects(page: Page) {
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Disciplinas e assuntos' }).click();
  return page.getByRole('dialog', { name: 'Configurações' });
}

test('a subject and its topics are registered in the settings', async ({ page }) => {
  await open(page);
  const dialog = await openSubjects(page);

  const search = dialog.getByRole('combobox', { name: 'Adicionar disciplina' });
  await search.fill('Língua Portuguesa');
  await search.press('Enter');
  await search.press('Escape');
  const subjects = dialog.getByRole('navigation', { name: 'Disciplinas' });
  await expect(subjects.getByRole('button', { name: 'Língua Portuguesa, 0 assuntos' })).toHaveAttribute('aria-current', 'true');

  const input = dialog.getByRole('textbox', { name: 'Novo assunto de Língua Portuguesa' });
  for (const topic of ['Gramática', 'Leitura e Interpretação de Textos']) {
    await input.fill(topic);
    await input.press('Enter');
    await expect(dialog.getByRole('textbox', { name: `Nome do assunto ${topic}` })).toHaveValue(topic);
  }
  await input.fill('gramatica');
  await input.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('já tem o assunto');
  // Esc clears the field first, and the dialog stays.
  await input.press('Escape');
  await expect(input).toHaveValue('');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expect(subjects.getByRole('button', { name: 'Língua Portuguesa, 2 assuntos' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog).toBeHidden();

  await open(page, '#questoes');
  await expect(page.getByRole('button', { name: 'Gramática', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Leitura e Interpretação de Textos', exact: true })).toBeVisible();

  const again = await openSubjects(page);
  await again.getByRole('button', { name: 'Remover assunto Gramática' }).click();
  await expect(again.getByRole('textbox', { name: 'Nome do assunto Gramática' })).toHaveCount(0);
  await expect(again.getByRole('button', { name: 'Remover assunto Leitura e Interpretação de Textos' })).toBeFocused();
});

test('on a narrow screen the subject is chosen from a list box', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const dialog = await openSubjects(page);
  const search = dialog.getByRole('combobox', { name: 'Adicionar disciplina' });
  for (const name of ['Redes', 'Auditoria']) {
    await search.fill(name);
    await search.press('Enter');
  }
  await search.press('Escape');
  const choice = dialog.getByRole('combobox', { name: 'Disciplina', exact: true });
  await expect(choice).toContainText('Auditoria (0 assuntos)');
  await choose(choice, 'Redes (0 assuntos)');
  await expect(dialog.getByRole('textbox', { name: 'Novo assunto de Redes' })).toBeVisible();
});

test('the defaults are restored from the settings', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Dados e backup' }).click();
  await page.getByRole('button', { name: 'Restaurar padrões' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
});

test('the review intervals are edited in the settings', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await pickDate(page, 'Data do estudo', '10/03/2020');
  await dialog.getByRole('button', { name: 'Adicionar' }).click();
  await expect(dialog).toBeHidden();

  const edit = async () => {
    await page.getByRole('button', { name: 'Configurações' }).click();
    await page.getByRole('button', { name: 'Intervalos de revisão' }).click();
  };
  await edit();
  await dialog.getByRole('button', { name: 'Remover R4' }).click();
  for (const [i, days] of ['3', '6', '12'].entries()) await dialog.getByRole('textbox', { name: `Dias até R${i + 1}` }).fill(days);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await dialog.getByRole('button', { name: 'Fechar' }).first().click();
  await expect(dialog).toBeHidden();

  await expect(roundButton(page, 'R1 de Roteamento')).toHaveAccessibleName(/13\/03\/2020/);
  await expect(roundButton(page, 'R3 de Roteamento')).toHaveAccessibleName(/31\/03\/2020/);
  await expect(page.getByRole('group', { name: 'R4 de Roteamento' })).toHaveCount(0);

  await open(page, '#questoes');
  await edit();
  await expect(dialog.getByRole('textbox', { name: 'Dias até R3' })).toHaveValue('12');
  await dialog.getByRole('button', { name: 'Adicionar revisão' }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Dias até R4' }).fill('30');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await dialog.getByRole('button', { name: 'Fechar' }).first().click();
  await expect(roundButton(page, 'R4 de Roteamento')).toHaveAccessibleName(/30\/04\/2020/);
});
