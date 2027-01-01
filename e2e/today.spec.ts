import { addSubject, expect, fillWeek, open, pickDate, test } from './helpers';

test('"Hoje" guides a new student to the cycle, then opens the app on the next block', async ({ page }) => {
  await open(page);
  await expect(page).not.toHaveURL(/#hoje/);
  await open(page, '#hoje');
  await page.getByRole('link', { name: 'Montar o ciclo' }).click();
  await addSubject(page, 'Redes');

  await open(page);
  await expect(page).toHaveURL(/#hoje$/);
  const study = page.getByRole('region', { name: 'Estude agora' });
  await expect(study).toContainText('Redes');
  await study.getByRole('button', { name: /^Começar/ }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(study.getByRole('status')).toContainText('Sessão em andamento');
});

test('a review due today is recorded from "Hoje"', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await pickDate(page, 'Data do estudo', '10/03/2030');
  await add.getByRole('button', { name: 'Adicionar' }).click();
  await expect(add).toBeHidden();

  await page.getByRole('link', { name: 'Hoje', exact: true }).click();
  const reviews = page.getByRole('region', { name: 'Revisões de hoje' });
  await reviews.getByRole('button', { name: /^R1 de Roteamento,/ }).click();
  const popover = page.getByRole('dialog', { name: 'R1 de Roteamento', exact: true });
  await popover.getByRole('textbox').first().fill('10');
  await popover.getByRole('textbox').nth(1).fill('9');
  await popover.getByRole('textbox').nth(1).press('Enter');
  await expect(reviews).toContainText('Nenhuma revisão pendente.');
});

test('"Hoje" asks for a backup once there is history, until one is exported', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#hoje');
  const reminder = page.getByRole('region', { name: 'Guarde uma cópia do seu histórico' });
  await expect(reminder).toHaveCount(0);

  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await add.getByRole('button', { name: 'Adicionar' }).click();
  await expect(add).toBeHidden();

  await open(page, '#hoje');
  const downloading = page.waitForEvent('download');
  await reminder.getByRole('button', { name: 'Exportar backup' }).click();
  await downloading;
  await expect(reminder).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Estude agora' })).toBeVisible();
  await expect(reminder).toHaveCount(0);
});

test('"Hoje" says how the week stands against the plan once something was studied', async ({ page }) => {
  // A Wednesday.
  await page.clock.install({ time: new Date('2030-03-13T15:00:00Z') });
  await open(page);
  await addSubject(page, 'Redes');
  await fillWeek(page, 2);
  await open(page, '#hoje');
  // 14 hours a week over the divisor of 3, all for one subject: a block of 280 minutes.
  await expect(page.getByRole('region', { name: 'Estude agora' })).toContainText('estude em 4 sessões');
  const effort = page.getByRole('region', { name: 'Seu ritmo' });
  await expect(effort).not.toContainText('plano');

  await page.getByRole('button', { name: /^Começar \d/ }).click();
  await page.clock.fastForward('01:00');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  await bar.getByRole('button', { name: 'Pausar' }).click();
  await bar.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(effort).toContainText('em dia com o plano');
  await expect(effort).toContainText('por dia nos 5 dias de estudo que restam');
});
