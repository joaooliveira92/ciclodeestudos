import { expect, test } from '@playwright/test';

// Without the shared fixture: the script is changed on the way in.
test.use({ serviceWorkers: 'block' });

test('a failed upgrade says the data is still there, not an empty app', async ({ page }) => {
  await page.route('**/assets/db.worker-*.js', async (route) => {
    const response = await route.fetch();
    const script = await response.text();
    expect(script).toContain('PRAGMA secure_delete = ON');
    await route.fulfill({ response, body: script.replace('PRAGMA secure_delete = ON', 'NOT SQL') });
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Não foi possível atualizar seus dados');
  await expect(page.getByRole('button', { name: 'Gerenciar disciplinas' })).toHaveCount(0);
});
