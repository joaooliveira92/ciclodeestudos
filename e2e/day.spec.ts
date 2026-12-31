import { addSubject, choose, expect, open, pickDate, test } from './helpers';

test('"Revisar hoje" follows the date past midnight', async ({ page }) => {
  // 23:59 in São Paulo, the eve of the first review.
  await page.clock.install({ time: new Date('2030-03-11T02:59:00Z') });
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await pickDate(page, 'Data do estudo', '10/03/2030');
  await add.getByRole('button', { name: 'Adicionar' }).click();

  await choose(page.getByRole('combobox', { name: 'Filtrar por situação' }), 'Revisar hoje');
  const topic = page.getByRole('button', { name: 'Roteamento', exact: true });
  await expect(topic).toHaveCount(0);
  await page.clock.fastForward('02:00');
  await expect(topic).toBeVisible();
});
