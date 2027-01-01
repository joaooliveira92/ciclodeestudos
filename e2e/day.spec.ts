import { addSubject, choose, expect, open, pickDate, test } from './helpers';

test('"Review today" follows the date past midnight', async ({ page }) => {
  // 23:59 in Sao Paulo, the eve of the first review.
  await page.clock.install({ time: new Date('2030-03-11T02:59:00Z') });
  await open(page);
  await addSubject(page, 'Notarial Practice');
  await open(page, '#questions');
  await page.getByRole('button', { name: 'New topic' }).first().click();
  const add = page.getByRole('dialog');
  await add.getByRole('textbox', { name: 'Topic' }).fill('Routing');
  await pickDate(page, 'Study date', '03/10/2030');
  await add.getByRole('button', { name: 'Add' }).click();

  await choose(page.getByRole('combobox', { name: 'Filter by status' }), 'Review today');
  const topic = page.getByRole('button', { name: 'Routing', exact: true });
  await expect(topic).toHaveCount(0);
  await page.clock.fastForward('02:00');
  await expect(topic).toBeVisible();
});
