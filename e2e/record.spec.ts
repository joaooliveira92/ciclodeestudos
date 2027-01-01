/** That what is on record is what happened: the day of a session, the place in the cycle and the reviews. */
import type { Locator, Page } from '@playwright/test';
import { addSubject, choose, expect, fillWeek, open, roundButton, test } from './helpers';

const bar = (page: Page) => page.getByRole('contentinfo', { name: 'Cronômetro' });

/** `minutes` with the app open, in jumps short enough not to pass for having closed it. */
async function study(page: Page, minutes: number) {
  for (let left = minutes; left > 0; left -= 2) await page.clock.fastForward(Math.min(2, left) * 60_000);
}

async function start(page: Page, subject: string) {
  await choose(bar(page).getByRole('combobox', { name: 'Disciplina' }), subject);
  await bar(page).getByRole('button', { name: 'Iniciar' }).click();
}

/** Opens the dialog of the running or paused session. */
async function finish(page: Page) {
  const pause = bar(page).getByRole('button', { name: 'Pausar' });
  if (await pause.isVisible()) await pause.click();
  await bar(page).getByRole('button', { name: 'Salvar' }).click();
  return page.getByRole('dialog', { name: 'Como foi a sessão?' });
}

async function save(page: Page) {
  const dialog = await finish(page);
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  // 09:00 in São Paulo.
  await page.clock.install({ time: new Date('2030-03-11T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Bancos');
});

test('a session paused on an earlier day takes no more time, and is saved to its own day', async ({ page }) => {
  await start(page, 'Redes');
  await study(page, 10);
  await bar(page).getByRole('button', { name: 'Pausar' }).click();

  await page.clock.setSystemTime(new Date('2030-03-12T22:00:00Z'));
  await page.reload();
  await expect(bar(page).getByRole('alert')).toContainText('Sessão de 11/03');
  await expect(bar(page).getByRole('button', { name: 'Retomar' })).toBeHidden();
  await expect(bar(page).getByRole('timer')).toHaveText(/^00:10:0/);
  await save(page);

  await page.goto('/#historico');
  await expect(page.getByRole('main')).toContainText('11/03/2030');
  await expect(page.getByRole('main')).not.toContainText('12/03/2030 1 atividade');
  await expect(bar(page).getByRole('button', { name: 'Iniciar' })).toBeVisible();
});

test('a short break across midnight can still be resumed', async ({ page }) => {
  // 23:50 in São Paulo.
  await page.clock.setSystemTime(new Date('2030-03-12T02:50:00Z'));
  await start(page, 'Redes');
  await study(page, 5);
  await bar(page).getByRole('button', { name: 'Pausar' }).click();
  await page.clock.fastForward('20:00');
  await expect(bar(page).getByRole('button', { name: 'Retomar' })).toBeVisible();
});

test('time dropped overnight ends the session where it stopped', async ({ page }) => {
  await start(page, 'Redes');
  await study(page, 10);
  await page.clock.setSystemTime(new Date('2030-03-12T11:00:00Z'));
  await page.reload();
  await bar(page).getByRole('button', { name: 'Não contar' }).click();
  await expect(bar(page).getByRole('alert')).toContainText('Sessão de 11/03');
  await expect(bar(page).getByRole('timer')).toHaveText(/^00:10:0/);
  await expect(bar(page).getByRole('button', { name: 'Pausar' })).toBeHidden();
});

test('a session outside the block under way leaves the cycle where it was', async ({ page }) => {
  // Hours give each block a length, so that 10 minutes leave one unfinished.
  await fillWeek(page, 2);
  await start(page, 'Redes');
  await study(page, 10);
  await save(page);

  await start(page, 'Bancos');
  await study(page, 5);
  const dialog = await finish(page);
  await dialog.getByText('Adicionar detalhes').click();
  await expect(dialog.getByRole('checkbox', { name: 'Continuar o ciclo a partir desta disciplina' })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('/#execucao');
  const resume = page.getByRole('region', { name: 'Onde continuar' });
  await expect(resume.getByRole('combobox', { name: 'Onde parei' })).toHaveText('Redes');
  await expect(resume.getByRole('textbox', { name: 'Tempo decorrido (min)' })).toHaveValue('10');
});

test('what is typed about a session survives closing and a reload, until it is saved or discarded', async ({ page }) => {
  const notes = (dialog: Locator) => dialog.getByRole('textbox', { name: 'Anotações (opcional)' });
  await start(page, 'Redes');
  await study(page, 10);
  let dialog = await finish(page);
  await dialog.getByText('Adicionar detalhes').click();
  await notes(dialog).fill('Rever NAT');
  await dialog.getByRole('textbox', { name: 'Páginas lidas (opcional)' }).fill('7');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  // What was written shows without asking for it.
  dialog = await finish(page);
  await expect(notes(dialog)).toHaveValue('Rever NAT');
  await page.reload();
  dialog = await finish(page);
  await expect(notes(dialog)).toHaveValue('Rever NAT');
  await expect(dialog.getByRole('textbox', { name: 'Páginas lidas (opcional)' })).toHaveValue('7');

  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await bar(page).getByRole('button', { name: 'Descartar sessão' }).click();
  await page.getByRole('button', { name: 'Descartar', exact: true }).click();
  // With no session under way the bar leaves Hoje until it is asked for.
  await page.getByRole('button', { name: 'Estudar outra coisa' }).click();
  await start(page, 'Redes');
  await study(page, 5);
  dialog = await finish(page);
  await expect(notes(dialog)).toBeHidden();
  await dialog.getByText('Adicionar detalhes').click();
  await expect(notes(dialog)).toHaveValue('');
  await notes(dialog).fill('Fim');
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('ciclo-pre.timer-draft'))).toBeNull();
});

test('a refused count opens the details that hold it', async ({ page }) => {
  await start(page, 'Redes');
  await study(page, 10);
  const dialog = await finish(page);
  await dialog.getByText('Adicionar detalhes').click();
  await dialog.getByRole('textbox', { name: 'Exercícios feitos' }).fill('5');
  await dialog.getByText('Adicionar detalhes').click();
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Exercícios feitos' })).toBeVisible();
});

test('the first session of a topic schedules its review', async ({ page }) => {
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await choose(add.getByRole('combobox', { name: 'Disciplina' }), 'Redes');
  await add.getByRole('button', { name: 'Adicionar' }).click();
  await expect(add).toBeHidden();

  await choose(bar(page).getByRole('combobox', { name: 'Disciplina' }), 'Redes');
  await choose(bar(page).getByRole('combobox', { name: 'Assunto (opcional)' }), 'Roteamento');
  await bar(page).getByRole('button', { name: 'Iniciar' }).click();
  await study(page, 10);
  await save(page);

  // One day later, without a reload in between.
  await expect(roundButton(page, 'R1 de Roteamento')).toHaveAccessibleName(/12\/03\/2030/);
});
