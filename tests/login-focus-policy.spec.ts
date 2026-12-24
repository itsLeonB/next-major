import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

for (const lang of ['id', 'en'] as const) {
  test(`top-level login keeps its initial and return focus policy: ${lang}`, async ({ page }) => {
    await page.goto(`/plans?lang=${lang}`);
    const opener = page.getByRole('button', { name: lang === 'en' ? 'Sign in' : 'Masuk', exact: true });
    await opener.click();
    const login = page.getByRole('dialog');
    await expect(login.getByRole('button', { name: lang === 'en' ? 'Close' : 'Tutup', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(login).toHaveCount(0);
    await expect(opener).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(login.getByRole('button', { name: lang === 'en' ? 'Close' : 'Tutup', exact: true })).toBeFocused();
    await login.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished)); });
    await page.mouse.click(1, 1);
    await expect(login).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

test.describe('touch login policy', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  for (const lang of ['id', 'en'] as const) {
    test(`touch focuses the login popup, including before a nested frame: ${lang}`, async ({ page }) => {
      await page.clock.install();
      await page.goto(`/plans?lang=${lang}`);
      const opener = page.getByRole('button', { name: lang === 'en' ? 'Sign in' : 'Masuk', exact: true });
      await opener.tap();
      const login = page.getByRole('dialog', { name: lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email', exact: true });
      await expect(login).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(login).toHaveCount(0);
      await expect(opener).toBeFocused();
      await opener.tap();
      await expect(login).toBeFocused();
      await login.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished)); });
      await page.touchscreen.tap(1, 1);
      await expect(login).toHaveCount(0);
      await expect(opener).toBeFocused();
      await page.goto(`/explore?lang=${lang}`);
      await catalogReady(page);
      const detail = page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true });
      await detail.tap();
      const parent = page.getByRole('dialog');
      await expect(parent.getByRole('heading', { name: 'MEXT Scholarship', exact: true })).toBeFocused();
      await parent.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished)); });
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
      const save = page.getByRole('button', { name: lang === 'en' ? 'Save & start a plan' : 'Simpan & mulai rencana', exact: true });
      await save.tap();
      await page.screenshot();
      await expect(login).toBeFocused();
      await page.keyboard.press('Escape');
      await page.clock.resume();
      await expect(login).toHaveCount(0);
      await expect(save).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(detail).toBeFocused();
    });
  }
});
