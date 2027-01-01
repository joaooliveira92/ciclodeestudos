import { addSubject, choose, expect, fillWeek, open, pickDate, test } from './helpers';

test('"Hoje" guides a new student to the cycle, then opens the app on the next block', async ({ page }) => {
  await open(page);
  await expect(page).not.toHaveURL(/#hoje/);
  await open(page, '#hoje');
  await page.getByRole('button', { name: 'Montar o ciclo' }).click();
  await expect(page.getByRole('dialog', { name: 'Perfil do Estudante' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();
  await open(page, '#ciclo');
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
  // Studying comes first: the reminder is below the day's reviews.
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toContainText([
    'Estude agora',
    'Revisões de hoje',
    'Guarde uma cópia do seu histórico',
  ]);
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
  await expect(page.getByRole('region', { name: 'Estude agora' })).toContainText('Bloco de 280 min: 4 sessões de 70,');
  await expect(page.getByRole('region', { name: 'Estude agora' })).not.toContainText('Faltam');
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
  // The block is now halfway, so what is left of it is what counts.
  await expect(page.getByRole('region', { name: 'Estude agora' })).toContainText('Faltam 279 min deste bloco: faça em 4 sessões');
});

test('"Hoje" words the split of a new block in English, with uneven sessions as a ceiling', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await fillWeek(page, 2);
  const monday = page.getByRole('textbox', { name: 'Horas líq. de Segunda' });
  await monday.fill('1');
  await monday.press('Enter');
  await expect(monday).toHaveValue('1');
  await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeAttached();
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('dialog', { name: 'Configurações' }).getByRole('button', { name: 'Idioma' }).click();
  await page.getByRole('radio', { name: 'English (US)' }).click();
  // The page reloads with Settings open again; wait for it before closing it.
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByRole('radio', { name: 'English (US)' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();

  // `open` waits for Portuguese text. 13 hours a week over the divisor of 3: a block of 260 minutes.
  await page.goto('/#hoje');
  await expect(page.getByRole('region', { name: 'Study now' })).toContainText('260-min block: 3 sessions of up to 87,');
});

test('"Hoje" offers one way to start, and brings the timer bar on request', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Bancos');
  await open(page, '#hoje');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  const study = page.getByRole('region', { name: 'Estude agora' });
  const other = study.getByRole('button', { name: 'Estudar outra coisa' });
  await expect(bar).toBeHidden();

  await other.click();
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), 'Bancos');
  await other.click();
  await expect(bar).toBeHidden();

  // The choice is kept, and the key starts what was picked.
  await other.click();
  await bar.getByRole('textbox', { name: /Contagem regressiva/ }).fill('');
  await page.locator('h1').click({ force: true });
  await page.keyboard.press('s');
  await expect(bar.getByRole('button', { name: 'Pausar' })).toBeVisible();
  await expect(bar).toContainText('Bancos');

  // A paused session keeps the bar; discarding it puts it away again.
  await bar.getByRole('button', { name: 'Pausar' }).click();
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Descartar sessão' }).click();
  await page.getByRole('button', { name: 'Descartar', exact: true }).click();
  await expect(bar).toBeHidden();

  // With the bar away, the key starts the card's block.
  await page.keyboard.press('s');
  await expect(bar).toContainText('Redes');
});
