import { test, expect, activateStudent, studentA } from './fixtures/clerk-mock/fixtures';

test.use({ trace: 'off' });
test.describe('fixture-session Support preferences', () => {
  test('Support applies confirmed saved motion after reload, independently of device motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await activateStudent(page, studentA, 'en', '/support?lang=en');
    await page.goto('/settings?lang=en');
    const language = page.getByRole('combobox', { name: /Display language|Bahasa tampilan/ });
    await language.selectOption('en');
    await page.getByRole('checkbox', { name: /^(?:Reduce motion|Kurangi animasi)\b/ }).check();
    await page.getByRole('button', { name: /Save preferences|Simpan pengaturan/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' })).toBeVisible();
    await page.goto('/support?lang=en&motion=on');
    await expect(page.locator('body')).toHaveAttribute('data-motion','off');
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-motion','off');
    const treat = page.getByRole('group', { name: 'Suggested amounts', exact: true }).getByRole('button', { name: /50.000/ });
    await treat.click();
    expect(await page.locator('.support-mascot').evaluate(el => el.getAnimations().length)).toBe(0);
    await expect(page.locator('.coffee-note')).toContainText('Rendang hits different.');
    await page.goto('/settings?lang=en');
    await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).uncheck();
    await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' })).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/support?lang=en');
    await expect(page.locator('body')).toHaveAttribute('data-motion','on');
    await page.getByRole('group', { name: 'Suggested amounts', exact: true }).getByRole('button', { name: /15.000/ }).click();
    expect(await page.locator('.support-mascot').evaluate(el => el.getAnimations().length)).toBe(0);
    await expect(page.locator('.coffee-note')).toContainText('Instant noodles. Instant mood boost.');
  });
});
