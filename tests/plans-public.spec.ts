import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';

for (const lang of ['en', 'id']) {
  for (const width of [390, 1440]) for (const reduced of ['device', 'app'] as const) {
    test(`login and Plans responsive/focus/motion: ${lang}-${width}-${reduced}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: reduced === 'device' ? 'reduce' : 'no-preference' });
      await page.goto(`/plans?lang=${lang}&motion=${reduced === 'app' ? 'off' : 'on'}`);
      const login = page.getByRole('button', { name: lang === 'en' ? 'Sign in' : 'Masuk', exact: true });
      await login.focus(); await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveCSS('animation-name', 'none');
      const close = dialog.getByRole('button', { name: lang === 'en' ? 'Close' : 'Tutup', exact: true });
      await close.focus(); await page.keyboard.press('Enter');
      await expect(dialog).toHaveCount(0);
      await expect(login).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await login.click();
      await page.screenshot({ path: info.outputPath(`login-${lang}-${width}-${reduced}.png`), fullPage: true });
    });
  }
  test('saving requires login, preserves the Catalog and restores focus: ' + lang, async ({ page }) => {
    await page.goto('/explore?lang=' + lang);
    const save = page.getByRole('button', { name: (lang === 'en' ? 'Save ' : 'Simpan ') + 'MEXT Scholarship', exact: true });
    await save.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email');
    if (process.env.VITE_CLERK_PUBLISHABLE_KEY) {
      await expect(dialog.getByRole('textbox', { name: 'Email', exact: true })).toBeVisible();
    } else {
      await expect(dialog.getByRole('textbox', { name: 'Email', exact: true })).toHaveCount(0);
      await expect(dialog).toContainText(lang === 'en' ? 'Sign-in is not configured' : 'Login belum dikonfigurasi');
    }
    await page.keyboard.press('Escape');
    await expect(save).toBeFocused();
    await expect(page.getByRole('article', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
  });

  test('Plans entry point stays private and has no-store HTML: ' + lang, async ({ page }) => {
    const response = await page.goto('/plans?lang=' + lang);
    expect(response?.headers()['cache-control']).toContain('private');
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByRole('heading', { name: lang === 'en' ? 'My plans' : 'Rencanaku', exact: true })).toBeVisible();
    await expect(page.getByText(lang === 'en' ? 'Sign in to see your saved plans.' : 'Masuk untuk melihat rencana tersimpan.', { exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
  });
}
