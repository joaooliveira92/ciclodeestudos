import type { Page } from '@playwright/test';
import { addSubject, choose, expect, open, openRound, pickDate, roundButton, test } from './helpers';

/** Adds a topic to the subject and records its first study, done today. */
async function study(page: Page, subject: string, topic: string, total: number, correct: number) {
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const dialog = page.getByRole('dialog');
  await choose(dialog.getByRole('combobox', { name: 'Disciplina' }), subject);
  await dialog.getByRole('textbox', { name: 'Assunto' }).fill(topic);
  await dialog.getByRole('button', { name: 'Adicionar' }).click();
  await expect(dialog).toBeHidden();
  await openRound(page, `Estudo de ${topic}`);
  await page.getByRole('textbox', { name: `Estudo de ${topic}: questões feitas` }).fill(String(total));
  const right = page.getByRole('textbox', { name: `Estudo de ${topic}: acertos` });
  await right.fill(String(correct));
  await right.press('Enter');
  await expect(roundButton(page, `Estudo de ${topic}`)).toContainText('%');
}

/** Restores the app's own backup with `minutes` added as the screens for `CH estudada` stored them: no activity. */
async function restoreStudied(page: Page, minutes: number) {
  const settings = page.getByRole('dialog', { name: 'Configurações' });
  const data = async (entry: string) => {
    await page.getByRole('button', { name: 'Configurações' }).click();
    await settings.getByRole('button', { name: 'Dados e backup' }).click();
    await settings.getByRole('button', { name: entry }).click();
  };

  // What the export writes, kept as it is made.
  await page.evaluate(() => {
    const create = URL.createObjectURL;
    URL.createObjectURL = (blob: Blob) => {
      void blob.text().then((text) => ((window as { exported?: string }).exported = text));
      return create.call(URL, blob);
    };
  });
  await data('Exportar backup');
  await page.waitForFunction(() => (window as { exported?: string }).exported);
  const backup = JSON.parse(await page.evaluate(() => (window as { exported?: string }).exported!));
  await settings.getByRole('button', { name: 'Fechar' }).first().click();
  await expect(settings).toBeHidden();

  const subject_id = backup.tables.subjects[0].id;
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  backup.tables.subject_progress = [{ subject_id, studied_minutes: minutes }];
  backup.tables.study_log = [{ subject_id, date, minutes }];

  const chooser = page.waitForEvent('filechooser');
  await data('Restaurar backup');
  await (await chooser).element().evaluate((input, json) => {
    const files = new DataTransfer();
    files.items.add(new File([json], 'antigo.json', { type: 'application/json' }));
    (input as HTMLInputElement).files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(backup));
  await page.getByRole('alertdialog').getByRole('button', { name: 'Substituir' }).click();
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeVisible();
  await settings.getByRole('button', { name: 'Fechar' }).first().click();
  await expect(settings).toBeHidden();
}

async function setTarget(page: Page, percent: number) {
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Meta de acerto' }).click();
  const dialog = page.getByRole('dialog', { name: 'Configurações' });
  await dialog.getByRole('textbox').fill(String(percent));
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await dialog.getByRole('button', { name: 'Fechar' }).first().click();
  await expect(dialog).toBeHidden();
}

test('the statistics follow the data, the subject in focus and the target', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await addSubject(page, 'Alemão');
  await open(page, '#questoes');
  await study(page, 'Redes', 'Roteamento', 40, 20);
  await study(page, 'Alemão', 'Crase', 40, 36);

  await open(page, '#estatisticas');
  const card = (name: string) => page.getByRole('region', { name, exact: true });
  // No points are registered, so both weigh the same: (50% + 90%) / 2.
  await expect(page.locator('[data-projection]')).toContainText('70,0%');
  await expect(page.locator('[data-steps] li')).toHaveCount(1);
  await expect(page.locator('[data-steps]')).toContainText('1. Redes');

  // A higher target puts the second subject to work too.
  await setTarget(page, 95);
  await expect(page.locator('[data-steps] li')).toHaveCount(2);
  await expect(card('Ênfase em jogo')).toContainText('95% de acerto');

  await page.getByRole('group', { name: 'Disciplina em foco' }).getByRole('button', { name: 'Alemão' }).click();
  await expect(page).toHaveURL(/#estatisticas\/\d+$/);
  await expect(page.locator('[data-projection]')).toContainText('90,0%');
  await expect(page.locator('[data-tiles]')).toContainText('40');
  await page.goBack();
  await expect(page.locator('[data-projection]')).toContainText('70,0%');

  await card('Curva de retenção').getByRole('button', { name: 'Tabela' }).click();
  await expect(card('Curva de retenção').getByRole('cell', { name: '70,0%' })).toBeVisible();

  // The plots are reached and read with the keyboard.
  const plot = card('Ênfase em jogo').locator('svg.recharts-surface');
  await plot.focus();
  await page.keyboard.press('ArrowRight');
  await expect(card('Ênfase em jogo').getByRole('status')).toContainText('questões');

  // Everything survives a reload.
  await open(page, '#estatisticas');
  await expect(card('Ênfase em jogo')).toContainText('95% de acerto');
});

test('the subjects are ranked by accuracy and open onto their topics', async ({ page }) => {
  await open(page);
  for (const name of ['Redes', 'Alemão', 'Bancos']) await addSubject(page, name);
  await open(page, '#questoes');
  await study(page, 'Alemão', 'Crase', 40, 36);
  await study(page, 'Redes', 'Camadas', 10, 9);
  await study(page, 'Redes', 'Roteamento', 40, 10);

  await open(page, '#estatisticas');
  const areas = page.locator('[data-areas]');
  const names = areas.locator('tbody th button');
  await expect(names).toHaveText(['Redes', 'Alemão', 'Bancos']);
  await expect(areas.getByRole('row', { name: /Bancos/ })).toContainText('Sem questões');

  await areas.getByRole('button', { name: '% de acerto' }).click();
  await expect(names).toHaveText(['Alemão', 'Redes', 'Bancos']);

  await areas.getByRole('button', { name: 'Redes', exact: true }).click();
  const topics = areas.locator('[data-topic]');
  await expect(topics).toHaveText([/Roteamento.*40.*10.*25,0%/, /Camadas.*10.*9.*90,0%/]);
  await areas.getByRole('link', { name: 'Abrir questões de Redes' }).click();
  await expect(page).toHaveURL(/#questoes\/\d+$/);
});

test('the countdown and the study hours start from what is recorded', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#estatisticas');
  await expect(page.getByText('Sem dados ainda')).toBeVisible();

  // Time typed as `CH estudada`, with no activity behind it, now only arrives in a backup.
  await restoreStudied(page, 90);

  await open(page, '#estatisticas');
  await page.getByRole('button', { name: 'Informe a data da prova' }).click();
  await pickDate(page, 'Data da prova', `31/12/${new Date().getFullYear() + 5}`);
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await open(page, '#estatisticas');
  await expect(page.locator('[data-countdown]')).toContainText('dias');
  const hours = page.getByRole('region', { name: 'Horas estudadas', exact: true });
  await hours.getByRole('button', { name: 'Tabela' }).click();
  await expect(hours.getByRole('cell', { name: '1,5' })).toBeVisible();

  // With a topic to meet a goal on, "Hoje" says what that takes a day.
  await open(page, '#questoes');
  await page.getByRole('button', { name: 'Novo assunto' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Assunto' }).fill('Roteamento');
  await add.getByRole('button', { name: 'Adicionar' }).click();
  await expect(add).toBeHidden();
  await open(page, '#hoje');
  await expect(page.getByRole('region', { name: 'Seu ritmo' })).toContainText('Questões por dia1 até a prova; você faz 0');
});

test('a subject and a topic can have their own accuracy target', async ({ page }) => {
  await open(page);
  await addSubject(page, 'Redes');
  await open(page, '#questoes');
  await study(page, 'Redes', 'Roteamento', 40, 30);
  const accuracy = page.getByRole('row', { name: /Roteamento/ }).getByRole('button', { name: /^Desempenho/ }).locator('span').first();
  // 75% against the general 85%.
  await expect(accuracy).toHaveClass(/text-caution/);

  const settings = page.getByRole('dialog', { name: 'Configurações' });
  const inSettings = async (label: string, value: string) => {
    await page.getByRole('button', { name: 'Configurações' }).click();
    await page.getByRole('button', { name: 'Disciplinas e assuntos' }).click();
    const field = settings.getByRole('textbox', { name: label });
    await field.fill(value);
    await field.press('Tab');
    await expect(page.getByRole('status').filter({ hasText: 'Alterações salvas' })).toBeAttached();
    await settings.getByRole('button', { name: 'Fechar' }).first().click();
    await expect(settings).toBeHidden();
  };

  await inSettings('Meta de acerto de Redes', '70');
  await expect(accuracy).toHaveClass(/text-ok/);
  await inSettings('Meta de acerto do assunto Roteamento', '95');
  await expect(accuracy).toHaveClass(/text-danger/);

  // The topic's edit dialog shows the same value, and emptying it goes back to the subject's.
  await open(page, '#questoes');
  await page.getByRole('row', { name: /Roteamento/ }).getByRole('button', { name: 'Roteamento', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar assunto' });
  const own = dialog.getByRole('textbox', { name: 'Meta de acerto (%)' });
  await expect(own).toHaveValue('95');
  await own.fill('');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(accuracy).toHaveClass(/text-ok/);
});
