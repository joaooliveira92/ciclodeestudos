import { addSubject, expect, open, test } from './helpers';

test('an activity is listed, counted in the charts and can be undone', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Matéria A');
  await addSubject(page, 'Matéria B');

  await open(page, '#atividades');
  const form = page.getByRole('region', { name: 'Registrar atividade' });
  for (const [subject, minutes] of [['Matéria A', '90'], ['Matéria B', '30']]) {
    await form.getByRole('combobox', { name: 'Disciplina' }).selectOption({ label: subject });
    await form.getByRole('textbox', { name: 'Tempo (min)' }).fill(minutes);
    await form.getByRole('button', { name: 'Registrar' }).click();
  }
  const list = page.getByRole('list', { name: 'Atividades registradas' });
  await expect(list.getByRole('listitem')).toHaveCount(2);

  await page.goto('/#acompanhamento');
  const time = page.getByRole('list', { name: 'Tempo por matéria' });
  await expect(time.getByRole('listitem')).toContainText(['Matéria A1h 30m · 75%', 'Matéria B30 min · 25%']);
  const chart = page.getByRole('region', { name: 'Linha do tempo' });
  await expect(chart.locator('.recharts-bar-rectangle path')).toHaveCount(2);
  await chart.getByRole('button', { name: 'Tabela' }).click();
  await expect(chart.getByRole('row').nth(1)).toContainText('2h 0m');

  await page.goto('/#atividades');
  await page.getByRole('button', { name: /^Excluir atividade de Matéria B/ }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);

  await page.reload();
  await expect(list.getByRole('listitem')).toHaveCount(2);
});
