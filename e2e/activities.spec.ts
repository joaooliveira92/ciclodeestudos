import type { Page } from '@playwright/test';
import { addSubject, expect, open, test } from './helpers';

/** Registers subjects through the form's own selector, then an activity for the one chosen. */
async function register(page: Page, subject: string, time: string, minutes: string) {
  await page.goto('/#nova-atividade');
  const form = page.getByRole('region', { name: 'Registrar atividade' });
  await form.getByRole('combobox', { name: 'Disciplina' }).selectOption({ label: subject });
  await form.getByLabel('Início').fill(time);
  await form.getByRole('textbox', { name: 'Tempo líquido (min)' }).fill(minutes);
  await form.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendário' })).toBeVisible();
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
  const topic = form.getByRole('combobox', { name: 'Conteúdo (opcional)' });
  await subject.selectOption({ label: '+ Nova disciplina…' });
  await nameIn(page, 'Nova disciplina', 'Matéria A');
  await expect(subject.locator('option:checked')).toHaveText('Matéria A');
  await topic.selectOption({ label: '+ Novo conteúdo…' });
  await nameIn(page, 'Novo conteúdo', 'Assunto 1');
  await expect(topic.locator('option:checked')).toHaveText('Assunto 1');

  await form.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveText('Informe o horário de início.');
  await form.getByLabel('Início').fill('08:15');
  await form.getByRole('textbox', { name: 'Tempo líquido (min)' }).fill('90');
  await form.getByRole('button', { name: 'Registrar', exact: true }).click();

  const calendar = page.getByRole('region', { name: 'Calendário' });
  await calendar.locator('[aria-current="date"]').click();
  const day = page.getByRole('dialog');
  await expect(day).toContainText('1 atividade, 1h 30m');
  await day.getByRole('link', { name: /Matéria A/ }).click();

  const edit = page.getByRole('region', { name: 'Editar atividade' });
  await edit.getByRole('combobox', { name: 'Disciplina' }).selectOption({ label: 'Editar disciplina…' });
  await nameIn(page, 'Editar disciplina', 'Matéria B');
  await edit.getByRole('combobox', { name: 'Conteúdo (opcional)' }).selectOption({ label: 'Editar conteúdo…' });
  await nameIn(page, 'Editar conteúdo', 'Assunto 2');
  await edit.getByRole('textbox', { name: 'Tempo líquido (min)' }).fill('45');
  await edit.getByRole('textbox', { name: 'Anotações (opcional)' }).fill('Rever o capítulo');
  await edit.getByRole('button', { name: 'Salvar' }).click();

  const recent = page.getByRole('list', { name: 'Atividades recentes' });
  await expect(recent).toContainText('08:15');
  await expect(recent).toContainText('Matéria BAssunto 2Rever o capítulo45 min');

  await page.goto('/#acompanhamento');
  await expect(page.getByRole('list', { name: 'Tempo por matéria' })).toContainText('45 min · 100%');

  await page.goto('/#atividades');
  await recent.getByRole('link').click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await expect(recent).toBeHidden();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(recent.getByRole('listitem')).toHaveCount(1);
  await page.reload();
  await expect(recent.getByRole('listitem')).toHaveCount(1);
});

test('the history groups by day and filters, and the calendar changes month', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Matéria A');
  await addSubject(page, 'Matéria B');
  await register(page, 'Matéria A', '07:00', '90');
  await register(page, 'Matéria B', '10:00', '30');

  const calendar = page.getByRole('region', { name: 'Calendário' });
  await expect(calendar.locator('[aria-current="date"]')).toHaveAccessibleName(/2 atividades, 2h 0m$/);
  await expect(calendar).toContainText('2h 0m neste mês.');
  await calendar.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(calendar).toContainText('Nenhuma atividade neste mês.');
  await calendar.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(calendar).toContainText('2h 0m neste mês.');

  await page.getByRole('navigation', { name: 'Navegação principal' }).filter({ visible: true }).getByRole('button', { name: 'Atividades' }).click();
  await page.getByRole('link', { name: /^Histórico/ }).click();
  const history = page.getByRole('region', { name: 'Histórico' });
  await expect(history.getByRole('status')).toHaveText('2 atividades, 2h 0m.');
  await expect(history.getByRole('listitem')).toContainText(['10:00', '07:00']);
  await page.getByRole('complementary', { name: 'Filtros' }).getByRole('combobox', { name: 'Disciplina' }).selectOption({ label: 'Matéria A' });
  await expect(history.getByRole('status')).toHaveText('1 atividade, 1h 30m.');
});

test('the timer leaves pauses out, survives a reload and asks how it went', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-10T12:00:00Z') });
  await open(page);
  const bar = page.getByRole('contentinfo', { name: 'Cronômetro' });
  const time = bar.getByRole('timer');
  await bar.getByRole('combobox', { name: 'Disciplina' }).selectOption({ label: '+ Nova disciplina…' });
  await nameIn(page, 'Nova disciplina', 'Matéria A');
  await bar.getByRole('button', { name: 'Iniciar' }).click();
  await page.clock.fastForward('10:00');
  await bar.getByRole('button', { name: 'Pausar' }).click();
  await page.clock.fastForward('05:00');
  await expect(time).toHaveText(/^00:10:0/);

  await page.reload();
  await expect(time).toHaveText(/^00:10:0/);
  await bar.getByRole('button', { name: 'Retomar' }).click();
  await expect(bar.getByRole('button', { name: 'Salvar' })).toBeHidden();
  await page.clock.fastForward('02:00');
  await bar.getByRole('button', { name: 'Pausar' }).click();
  await bar.getByRole('button', { name: 'Salvar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Como foi a sessão?' });
  await dialog.getByRole('textbox', { name: 'Anotações (opcional)' }).fill('Fluiu bem');
  await dialog.getByRole('button', { name: 'Salvar atividade' }).click();
  await expect(dialog).toBeHidden();
  await expect(bar.getByRole('button', { name: 'Iniciar' })).toBeVisible();

  await page.goto('/#atividades');
  // Started at 12:00 UTC, which is 09:00 in São Paulo.
  const recent = page.getByRole('list', { name: 'Atividades recentes' });
  await expect(recent).toContainText('09:00');
  await expect(recent).toContainText('Fluiu bem12 min');
});
