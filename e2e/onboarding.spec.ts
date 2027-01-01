import { dateButton, expect, open, pickDate, test } from './helpers';

test('a brand-new student is set up step by step, with a gradual start', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-03-11T15:00:00Z') });
  await open(page, '#hoje');
  await page.getByRole('button', { name: 'Montar o ciclo' }).click();

  const wizard = page.getByRole('dialog', { name: 'Perfil do Estudante' });
  await wizard.getByRole('button', { name: 'Avançar' }).click();
  await expect(wizard.getByText('Informe seu nome.')).toBeVisible();
  await wizard.getByRole('textbox', { name: 'Nome' }).fill('Ana');
  await wizard.getByRole('textbox', { name: 'Área ou carreira' }).fill('Fiscal');
  await wizard.getByRole('button', { name: 'Avançar' }).click();

  const routine = page.getByRole('dialog', { name: 'Objetivo e Rotina' });
  await routine.getByRole('button', { name: 'Voltar' }).click();
  await expect(wizard.getByRole('textbox', { name: 'Nome' })).toHaveValue('Ana');
  await wizard.getByRole('button', { name: 'Avançar' }).click();

  await routine.getByRole('textbox', { name: 'Objetivo de estudo' }).fill('Receita Federal');
  await pickDate(page, 'Data da prova', '01/03/2030');
  await expect(routine.getByText('A data da prova precisa ser depois de hoje.')).toBeVisible();
  await pickDate(page, 'Data da prova', '15/09/2030');
  await expect(dateButton(page, 'Data da prova')).toContainText('15/09/2030');

  const hours = routine.getByRole('textbox', { name: 'Horas de estudo por dia' });
  await hours.fill('3');
  await expect(routine.getByRole('button', { name: 'Aplicar rampa progressiva' })).toHaveCount(0);
  await hours.fill('5');
  await expect(routine).toContainText('35 h por semana');
  await routine.getByRole('button', { name: 'Aplicar rampa progressiva' }).click();
  await expect(routine).toContainText('até 5 h na semana 6');
  await expect(routine).toContainText('21 h por semana');
  await routine.getByRole('button', { name: 'Concluir e montar o ciclo' }).click();

  await expect(page).toHaveURL(/#ciclo$/);
  const monday = page.getByRole('textbox', { name: 'Horas líq. de Segunda' });
  await expect(monday).toHaveValue('3');

  // Set up once: from here on the button goes straight to the cycle.
  await page.getByRole('link', { name: 'Hoje', exact: true }).click();
  await page.getByRole('link', { name: 'Montar o ciclo' }).click();
  await expect(page).toHaveURL(/#ciclo$/);

  // Two weeks later the ramp-up takes its first step.
  await page.clock.setSystemTime(new Date('2030-03-25T15:00:00Z'));
  await open(page);
  await page.reload();
  await expect(monday).toHaveValue('3,5');
});
