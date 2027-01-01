import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, pickDate, test } from './helpers';

/** Registers subjects through the form's own selector, then an activity for the one chosen. */
async function register(page: Page, subject: string, time: string, minutes: string) {
  await page.goto('/#nova-atividade');
  const form = page.getByRole('region', { name: 'Registrar atividade' });
  await choose(form.getByRole('combobox', { name: 'Disciplina' }), subject);
  await form.getByLabel('Início').fill(time);
  await form.getByRole('textbox', { name: 'Tempo de foco (min)' }).fill(minutes);
  await form.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendário' })).toBeVisible();
}

/** `minutes` with the app open, in jumps short enough not to pass for having closed it. */
async function study(page: Page, minutes: number) {
  for (let left = minutes; left > 0; left -= 2) await page.clock.fastForward(Math.min(2, left) * 60_000);
}

async function nameIn(page: Page, title: string, name: string) {
  const dialog = page.getByRole('dialog', { name: title });
  await dialog.getByRole('textbox', { name: 'Nome' }).fill(name);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

test('a subject and a topic are registered from the form, and the activity is edited and deleted', async ({ page }) => {
  await open(page, '#nova-atividade');
  const form = page.getByRole('region', { name: 'Registrar atividade' });
  const subject = form.getByRole('combobox', { name: 'Disciplina' });
  const topic = form.getByRole('combobox', { name: 'Assunto (opcional)' });
  await choose(subject, '+ Nova disciplina…');
  await nameIn(page, 'Nova disciplina', 'Disciplina A');
  await expect(subject).toHaveText('Disciplina A');
  await choose(topic, '+ Novo assunto…');
  await nameIn(page, 'Novo assunto', 'Assunto 1');
  await expect(topic).toHaveText('Assunto 1');

  await form.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Informe o horário de início.');
  await form.getByLabel('Início').fill('08:15');
  await form.getByRole('textbox', { name: 'Tempo de foco (min)' }).fill('90');
  await form.getByRole('button', { name: 'Registrar', exact: true }).click();

  const calendar = page.getByRole('region', { name: 'Calendário' });
  await calendar.locator('[aria-current="date"]').click();
  const day = page.getByRole('dialog');
  await expect(day).toContainText('1 atividade · Tempo de foco: 1h 30m · Pausas: — · Eficiência: —');
  await day.getByRole('link', { name: /Disciplina A/ }).click();

  const edit = page.getByRole('region', { name: 'Editar atividade' });
  await choose(edit.getByRole('combobox', { name: 'Disciplina' }), 'Editar disciplina…');
  await nameIn(page, 'Editar disciplina', 'Disciplina B');
  await choose(edit.getByRole('combobox', { name: 'Assunto (opcional)' }), 'Editar assunto…');
  await nameIn(page, 'Editar assunto', 'Assunto 2');
  await edit.getByRole('textbox', { name: 'Tempo de foco (min)' }).fill('45');
  await edit.getByRole('textbox', { name: 'Anotações (opcional)' }).fill('Rever o capítulo');
  await edit.getByRole('button', { name: 'Salvar' }).click();

  const recent = page.getByRole('list', { name: 'Atividades recentes' });
  await expect(recent).toContainText('08:15');
  await expect(recent).toContainText('Disciplina BAssunto 2Pausas: — · Eficiência: —Rever o capítulo45 min');

  await page.goto('/#acompanhamento');
  await expect(page.getByRole('list', { name: 'Tempo por disciplina' })).toContainText('45 min · 100%');

  await page.goto('/#atividades');
  await recent.getByRole('link').click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await expect(recent).toBeHidden();
  // The entry also moved the cycle, whose toast offers its own undo.
  await page.locator('.toast', { hasText: 'Atividade excluída' }).getByRole('button', { name: 'Desfazer' }).click();
  await expect(recent.getByRole('listitem')).toHaveCount(1);
  await page.reload();
  await expect(recent.getByRole('listitem')).toHaveCount(1);
});

test('the history groups by day and filters, and the calendar changes month', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Disciplina A');
  await addSubject(page, 'Disciplina B');
  await register(page, 'Disciplina A', '07:00', '90');
  await register(page, 'Disciplina B', '10:00', '30');

  const calendar = page.getByRole('region', { name: 'Calendário' });
  await expect(calendar.locator('[aria-current="date"]')).toHaveAccessibleName(/2 atividades, 2h 0m$/);
  await expect(calendar).toContainText('2h 0m neste mês.');
  await calendar.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(calendar).toContainText('Nenhuma atividade neste mês.');
  await calendar.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(calendar).toContainText('2h 0m neste mês.');

  await page.getByRole('navigation', { name: 'Navegação principal' }).filter({ visible: true }).getByRole('link', { name: 'Atividades' }).click();
  await page.getByRole('link', { name: /^Histórico/ }).click();
  const history = page.getByRole('region', { name: 'Histórico' });
  await expect(history.getByRole('status')).toHaveText('2 atividades, 2h 0m.');
  await expect(history.getByRole('listitem')).toContainText(['10:00', '07:00']);
  await choose(page.getByRole('complementary', { name: 'Filtros' }).getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await expect(history.getByRole('status')).toHaveText('1 atividade, 1h 30m.');
});

test('the timer leaves pauses out, survives a reload and asks how it went', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  const time = bar.getByRole('timer');
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), '+ Nova disciplina…');
  await nameIn(page, 'Nova disciplina', 'Disciplina A');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  await study(page, 10);
  await bar.getByRole('button', { name: 'Pausar' }).click();
  await page.clock.fastForward('05:00');
  await expect(time).toHaveText(/^00:10:0/);

  await page.reload();
  await expect(time).toHaveText(/^00:10:0/);
  await bar.getByRole('button', { name: 'Retomar' }).click();
  await expect(bar.getByRole('button', { name: 'Salvar' })).toBeHidden();
  await study(page, 2);
  await bar.getByRole('button', { name: 'Pausar' }).click();
  await bar.getByRole('button', { name: 'Salvar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Como foi a sessão?' });
  // Five minutes paused and resumed from; the pause before saving doesn't count.
  await expect(dialog.locator('[data-session]')).toContainText(/Tempo de foco00:12:0\d/);
  // Only the time, the subject, the topic and the save button show first.
  await expect(dialog).not.toContainText(/Pausas|Eficiência/);
  await expect(dialog.getByRole('textbox', { name: 'Anotações (opcional)' })).toBeHidden();
  await dialog.getByText('Adicionar detalhes').click();
  await dialog.getByRole('textbox', { name: 'Anotações (opcional)' }).fill('Fluiu bem');
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog).toBeHidden();
  // Saved on "Hoje", where the idle bar stays out of the way.
  await expect(bar).toBeHidden();

  await page.goto('/#atividades');
  // Started at 12:00 UTC, which is 09:00 in São Paulo.
  const recent = page.getByRole('list', { name: 'Atividades recentes' });
  await expect(recent).toContainText('09:00');
  await expect(recent).toContainText(/Pausas: 1 \(00:05:0\d\) · Eficiência: 70,\d%Fluiu bem12 min/);
});

test('the tracking views step through periods and take custom dates', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Disciplina A');
  await register(page, 'Disciplina A', '07:00', '90');

  await page.goto('/#acompanhamento');
  const time = page.getByRole('region', { name: 'Tempo de estudo' });
  const list = time.getByRole('list', { name: 'Tempo por disciplina' });
  await expect(time).toContainText('março de 2026');
  await time.getByRole('button', { name: 'Período anterior' }).click();
  await expect(time).toContainText('fevereiro de 2026');
  await expect(list).toBeHidden();
  await time.getByRole('button', { name: 'Próximo período' }).click();
  await time.getByRole('button', { name: 'Por semana' }).click();
  await expect(time).toContainText('08/03/2026 a 14/03/2026');
  await expect(list).toContainText('1h 30m · 100%');
  await time.getByRole('button', { name: 'Total' }).click();
  await expect(time.getByRole('button', { name: 'Período anterior' })).toBeDisabled();

  await time.getByRole('button', { name: 'Customizar' }).click();
  await pickDate(page, 'Data final', '01/03/2026');
  await time.getByRole('button', { name: 'Atualizar' }).click();
  await expect(list).toBeHidden();
  await time.getByRole('button', { name: 'Data final: 01/03/2026' }).click();
  await page.getByRole('button', { name: 'Limpar data' }).click();
  await time.getByRole('button', { name: 'Atualizar' }).click();
  await expect(list).toContainText('1h 30m');

  await page.getByRole('button', { name: 'Linha do tempo', exact: true }).click();
  const chart = page.getByRole('region', { name: 'Linha do tempo' });
  await expect(chart).toContainText('por dia?');
  await expect(chart).toContainText('08/03/2026 a 14/03/2026');
  await chart.getByRole('button', { name: 'Por mês' }).click();
  await expect(chart).toContainText('por semana?');
  await chart.getByRole('button', { name: 'Tabela' }).click();
  await expect(chart.getByRole('row').nth(1)).toContainText('08/03/2026 a 14/03/2026');
  await chart.getByRole('button', { name: 'Período anterior' }).click();
  await expect(chart).toContainText('Nenhum tempo registrado neste período.');
  await expect(chart.getByRole('button', { name: 'Por semana' })).toBeVisible();
});

test('the questions of a session are recorded and count in the statistics', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Disciplina A');
  await page.goto('/#nova-atividade');
  const form = page.getByRole('region', { name: 'Registrar atividade' });
  await choose(form.getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await form.getByLabel('Início').fill('08:00');
  await form.getByRole('textbox', { name: 'Tempo de foco (min)' }).fill('30');
  await form.getByRole('textbox', { name: 'Exercícios feitos' }).fill('20');
  await form.getByRole('textbox', { name: 'Acertos' }).fill('21');
  await form.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Os acertos não podem passar dos exercícios feitos.');
  await form.getByRole('textbox', { name: 'Acertos' }).fill('15');
  await form.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Atividades recentes' })).toContainText('Exercícios feitos: 20 · Acertos: 15 (75,0%)');

  await page.goto('/#estatisticas');
  const areas = page.locator('[data-areas]');
  await areas.getByRole('button', { name: 'Disciplina A' }).click();
  await expect(areas.locator('[data-topic]')).toHaveText([/Sem assunto.*20.*15.*75,0%/]);
  await expect(page.locator('[data-tiles]')).toContainText('75,0%');
});

test('a countdown pauses and rings at zero, and saving it records where to resume', async ({ page }) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      (window as { beeps?: number }).beeps = ((window as { beeps?: number }).beeps ?? 0) + 1;
      return create.call(this);
    };
  });
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Disciplina A');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await bar.getByRole('textbox', { name: /Contagem regressiva/ }).fill('2');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  const left = bar.getByRole('timer', { name: 'Tempo restante' });
  await page.clock.runFor('01:00');
  await expect(left).toHaveText(/^00:0(1:00|0:5\d)$/);
  // The clock can show the time studied instead, also after a reload.
  await left.dblclick();
  await expect(bar.getByRole('timer', { name: 'Tempo de estudo' })).toHaveText(/^00:0(1:0\d|0:5\d)$/);
  await open(page);
  await expect(bar.getByRole('timer', { name: 'Tempo de estudo' })).toBeVisible();
  await page.getByRole('button', { name: 'Configurações' }).click();
  const settings = page.getByRole('dialog', { name: 'Configurações' });
  await settings.getByRole('button', { name: 'Cronômetro' }).click();
  await expect(settings.getByRole('radio', { name: 'Tempo decorrido' })).toBeChecked();
  await settings.getByRole('radio', { name: 'Tempo restante' }).check();
  await settings.getByRole('button', { name: 'Fechar' }).click();
  await expect(left).toBeVisible();
  await page.clock.runFor('02:00');
  await expect(bar.getByRole('alert')).toContainText('Bloco concluído');
  // The break is on the clock, and the block can no longer be resumed.
  await expect(bar.getByRole('timer', { name: 'Tempo de pausa' })).toHaveText(/^00:0[34]:\d\d$/);
  await expect(bar).toContainText('Estudado 00:02:00');
  await expect(bar.getByRole('button', { name: 'Retomar' })).toBeHidden();
  expect(await page.evaluate(() => (window as { beeps?: number }).beeps)).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Silenciar' }).click();
  await expect(bar.getByRole('alert')).toBeHidden();

  await bar.getByRole('button', { name: 'Salvar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Como foi a sessão?' });
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog).toBeHidden();
  // The next session waits for the break to end.
  await page.goto('/#hoje');
  const study = page.getByRole('region', { name: 'Estude agora' });
  await expect(study).toContainText('Pausa:');
  await expect(study.getByRole('button', { name: /^Começar/ })).toBeHidden();
  await expect(bar.getByRole('button', { name: 'Iniciar' })).toBeHidden();
  await page.clock.runFor('05:00');
  await expect(study.getByRole('button', { name: /^Começar/ })).toBeVisible();
  await expect(bar).toBeHidden();
  await page.goto('/#execucao');
  const resume = page.getByRole('region', { name: 'Onde continuar' });
  await expect(resume.getByRole('textbox', { name: 'Tempo decorrido (min)' })).toHaveValue('2');
  await expect(resume).toContainText('Disciplina A');
});

test('time with the app closed is counted only if the student says so', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Disciplina A');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  await study(page, 10);
  await page.clock.fastForward('09:00:00');
  await page.reload();
  await expect(bar.getByRole('alert')).toContainText('09:00:0');
  await bar.getByRole('button', { name: 'Não contar' }).click();
  await expect(bar.getByRole('timer')).toHaveText(/^00:10:0/);
  await expect(bar.getByRole('button', { name: 'Pausar' })).toBeVisible();
});

test('time away inside a countdown is counted by default, and the answer can be undone', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Disciplina A');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await bar.getByRole('textbox', { name: /Contagem regressiva/ }).fill('60');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  await expect(page).toHaveTitle(/^(01:00:00|00:59:5\d) · /);
  await page.clock.fastForward('20:00');
  await page.reload();
  const count = bar.getByRole('button', { name: 'Contar', exact: true });
  await expect(count).toHaveClass(/btn-primary/);
  await count.click();
  await expect(bar.getByRole('timer')).toHaveText(/^00:(40:0|39:5)/);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await bar.getByRole('button', { name: 'Não contar' }).click();
  await expect(bar.getByRole('timer')).toHaveText(/^00:(59:|60:|01:00:)/);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(count).toBeVisible();
});

test('a running session keeps the screen on, and the end of a countdown is notified', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as { locks?: boolean[]; notices?: string[] };
    seen.locks = [];
    seen.notices = [];
    // The real ones depend on the machine: a headless browser shows nothing and may refuse the lock.
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: async () => {
          const index = seen.locks!.push(true) - 1;
          const lock = { released: false, release: async () => void ((lock.released = true), (seen.locks![index] = false)) };
          return lock;
        },
      },
    });
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
    ServiceWorkerRegistration.prototype.showNotification = async (title) => void seen.notices!.push(title);
  });
  const seen = () =>
    page.evaluate(() => {
      const { locks, notices } = window as { locks?: boolean[]; notices?: string[] };
      return [locks, notices];
    });
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await addSubject(page, 'Disciplina A');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await bar.getByRole('textbox', { name: /Contagem regressiva/ }).fill('1');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  await expect.poll(seen).toEqual([[true], []]);
  await page.clock.runFor('01:05');
  await expect.poll(seen).toEqual([[false], ['Bloco concluído']]);
});

test('an alarm not yet silenced sounds again after a reload, on the first click', async ({ page }) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      (window as { beeps?: number }).beeps = ((window as { beeps?: number }).beeps ?? 0) + 1;
      return create.call(this);
    };
  });
  const beeps = () => page.evaluate(() => (window as { beeps?: number }).beeps ?? 0);
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  await addSubject(page, 'Disciplina A');
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  await choose(bar.getByRole('combobox', { name: 'Disciplina' }), 'Disciplina A');
  await bar.getByRole('textbox', { name: /Contagem regressiva/ }).fill('1');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  await page.clock.runFor('01:05');
  await expect(bar.getByRole('alert')).toContainText('Bloco concluído');

  await open(page);
  await expect(bar.getByRole('alert')).toContainText('Bloco concluído');
  // Longer than the alarm lasts: the time it could not be heard does not count.
  await page.clock.runFor('02:00');
  expect(await beeps()).toBe(0);
  await page.mouse.click(5, 300);
  await expect.poll(async () => (await page.clock.runFor('00:02'), beeps())).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Silenciar' }).click();
});

test('the subject of the timer is found by typing part of its name', async ({ page }) => {
  await open(page);
  for (const name of ['Língua Portuguesa', 'Direito Administrativo']) await addSubject(page, name);
  const box = page.getByRole('contentinfo', { name: 'Cronômetro' }).getByRole('combobox', { name: 'Disciplina' });
  // Tab accepts the suggestion, Enter the highlighted one (accents aside), and Esc keeps what was chosen.
  await box.click();
  await box.pressSequentially('dir');
  await box.press('Tab');
  await expect(box).toHaveValue('Direito Administrativo');
  await box.fill('lingua');
  await box.press('Enter');
  await expect(box).toHaveValue('Língua Portuguesa');
  await box.fill('zzz');
  await box.press('Escape');
  await expect(box).toHaveValue('Língua Portuguesa');
});
