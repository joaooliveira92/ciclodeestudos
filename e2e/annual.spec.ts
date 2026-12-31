import { addSubject, choose, expect, open, test } from './helpers';

test('the year shows what was recorded, and follows edits and deletes', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-07-15T12:00:00-03:00'));
  await open(page);
  await addSubject(page, 'Redes');

  await open(page, '#nova-atividade');
  const main = page.getByRole('main');
  await choose(main.getByRole('combobox', { name: 'Disciplina' }), 'Redes');
  await main.getByLabel('Início').fill('08:00');
  await main.getByRole('textbox', { name: 'Tempo de foco (min)' }).fill('90');
  await main.getByRole('textbox', { name: 'Páginas lidas (opcional)' }).fill('25');
  await main.getByRole('button', { name: 'Registrar', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Calendário' })).toBeVisible();

  await page.goto('/#anual');
  const totals = page.getByLabel('Totais do ano');
  await expect(totals).toContainText('1h 30m');
  await expect(totals).toContainText('25');
  await expect(page.getByRole('group', { name: 'Comparação com o ano anterior' })).toContainText('Sem base de comparação');
  await expect(page.getByLabel('Sequências')).toContainText('1 dia');

  const year = page.getByRole('group', { name: 'Dias de 2026' });
  await expect(year.getByRole('button')).toHaveCount(365);
  const today = year.getByRole('button', { name: '15/07/2026: 1h 30m' });
  await expect(today).toHaveAttribute('data-level', '4');
  await today.click();
  const details = page.getByRole('region', { name: 'Detalhes de 15/07/2026' });
  await expect(details).toContainText('Páginas lidas: 25');
  await today.press('ArrowDown');
  await expect(year.getByRole('button', { name: '16/07/2026: sem estudo' })).toBeFocused();

  await details.getByRole('link', { name: /Redes/ }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.goto('/#anual');
  await expect(year.getByRole('button', { name: '15/07/2026: sem estudo' })).toBeVisible();
  await expect(totals).not.toContainText('1h 30m');

  // Nothing recorded before this year, so there is no year to go back to.
  await expect(page.getByRole('button', { name: 'Ano anterior' })).toBeDisabled();
});

test('the year view follows the English language setting', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-07-15T12:00:00-03:00'));
  await page.addInitScript(() => localStorage.setItem('ciclo-pre-locale', 'en-US'));
  await page.goto('/#anual');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Year view');
  await expect(page.getByLabel('Year totals')).toContainText('Pages');
  await expect(page.getByRole('group', { name: 'Days of 2026' }).getByRole('button', { name: '07/15/2026: no study' })).toBeVisible();
});
