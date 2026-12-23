import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/clerk-mock/fixtures';

for (const lang of ['id', 'en'] as const) {
  test(`closing login respects a new focus target in its comparison parent: ${lang}`, async ({ page }) => {
    await page.clock.install();
    await page.goto('/explore?lang=' + lang);
    await catalogReady(page);
    await page.getByRole('article').nth(0).getByRole('checkbox').check();
    await page.getByRole('article').nth(1).getByRole('checkbox').check();
    const compare = page.getByRole('button', { name: lang === 'en' ? 'Compare (2)' : 'Bandingkan (2)', exact: true });
    await compare.click();
    await page.getByRole('button', { name: lang === 'en' ? 'Save choices & continue' : 'Simpan pilihan & lanjutkan', exact: true }).click();
    const login = page.getByRole('dialog', { name: lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email', exact: true });
    await expect(login.getByRole('button', { name: lang === 'en' ? 'Close' : 'Tutup', exact: true })).toBeFocused();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    await page.keyboard.press('Escape');
    const table = page.getByRole('region', { name: lang === 'en' ? 'Comparison table, scroll horizontally to see every choice' : 'Tabel perbandingan, geser ke samping untuk melihat semua pilihan', exact: true });
    await table.click({ position: { x: 4, y: 4 } });
    await expect(table).toBeFocused();
    await page.clock.resume();
    await expect(login).toHaveCount(0);
    await expect(table).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(compare).toBeFocused();
  });

  for (const motion of ['on', 'app', 'device'] as const) {
    for (const opening of ['interrupted', 'complete'] as const) {
      test(`nested login returns focus without closing its parent: ${lang}-${motion}-${opening}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: motion === 'device' ? 'reduce' : 'no-preference' });
        await page.clock.install();
        await page.goto(`/explore?lang=${lang}&motion=${motion === 'app' ? 'off' : 'on'}`);
        await catalogReady(page);
        const detailTrigger = page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true });
        await detailTrigger.click();
        const save = page.getByRole('button', { name: lang === 'en' ? 'Save & start a plan' : 'Simpan & mulai rencana', exact: true });
        await expect(save).toBeVisible();
        if (opening === 'interrupted') await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
        await save.click();
        const login = page.getByRole('dialog', { name: lang === 'en' ? 'Sign in with an email code' : 'Masuk dengan kode email', exact: true });
        const close = login.getByRole('button', { name: lang === 'en' ? 'Close' : 'Tutup', exact: true });
        await expect(login).toBeVisible();
        if (opening === 'interrupted') {
          // Paint the opened child before its queued focus frame, as on a busy main thread.
          await page.screenshot();
        } else {
          await expect(close).toBeFocused();
          await login.evaluate(async element => { await Promise.all(element.getAnimations().map(animation => animation.finished)); });
          await page.keyboard.press('Tab');
          await expect(close).toBeFocused();
        }
        await page.keyboard.press('Escape');
        if (opening === 'interrupted') await page.clock.resume();
        await expect(login).toHaveCount(0);
        await expect(save).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        const back = page.getByRole('button', { name: lang === 'en' ? 'Back' : 'Kembali', exact: true });
        await expect(back).toBeFocused();
        await page.screenshot();
        await expect(back).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(detailTrigger).toBeFocused();
        await expect(page.getByRole('dialog')).toHaveCount(0);
      });
    }
  }
}
