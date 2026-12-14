import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';

for (const lang of ['id','en']) for (const width of [390,1440]) {
  test('legacy public Home and generated poses: ' + width + '-' + lang, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.goto('/?lang=' + lang);
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(image => image.decode().catch(() => {}))); });
    await expect(page).toHaveScreenshot(['home', `${width}-${lang}-fresh-home.png`], { fullPage: true });
    await page.getByRole('button', { name: lang === 'en' ? 'View achievements' : 'Lihat pencapaian', exact: true }).click();
    await page.getByRole('button', { name: lang === 'en' ? 'Meet Majo’s expressions' : 'Kenali ekspresi Majo', exact: true }).click();
    const buttons = page.locator('.pose-button');
    for (const [i, pose] of ['wave','search','study','plan','celebrate','rest'].entries()) {
      const button = buttons.nth(i);
      await expect(button.locator(':scope > span').first()).toHaveScreenshot(['home', `${width}-${lang}-pose-${pose}.png`]);
    }
  });
  test('public profile and settings explain server saves without guest records: ' + width + '-' + lang, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const privateRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/_serverFn/') && (request.postData()?.includes('initiatingSessionId') || decodeURIComponent(request.url()).includes('initiatingSessionId'))) privateRequests.push(request.url()); });
    await page.goto('/profile?lang=' + lang);
    await expect(page.getByRole('heading', { name: lang === 'en' ? 'Sign in to save your study goals.' : 'Masuk untuk menyimpan tujuan studimu.', exact: true })).toBeVisible();
    await expect(page.getByRole('main')).toContainText(lang === 'en' ? 'not in this browser' : 'bukan di browser ini');
    await page.getByRole('main').getByRole('link', { name: lang === 'en' ? 'Settings' : 'Pengaturan', exact: true }).click();
    await page.getByRole('link', { name: lang === 'en' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', lang === 'en' ? 'id' : 'en');
    await expect(page.getByRole('main')).not.toContainText(/JSON|ChatGPT|Delete account|Hapus akun/);
    expect(privateRequests).toEqual([]);
    expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
for (const source of ['device','app']) test('Home greeting and gallery keep keyboard/status feedback with ' + source + ' reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: source === 'device' ? 'reduce' : 'no-preference' });
  await page.goto('/?lang=en&motion=' + (source === 'app' ? 'off' : 'on'));
  const greet = page.getByRole('button', { name: 'Say hello to Majo', exact: true });
  await greet.focus(); await page.keyboard.press('Space');
  await expect(greet).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: 'You’ve got this. I’m right here.' })).toBeVisible();
  expect(await greet.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  await page.getByRole('button', { name: 'View achievements', exact: true }).click();
  const gallery = page.getByRole('button', { name: 'Meet Majo’s expressions', exact: true });
  await gallery.click();
  const celebrate = page.getByRole('button', { name: 'Celebrate', exact: true });
  await celebrate.focus(); await page.keyboard.press('Enter');
  await expect(celebrate).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status').filter({ hasText: 'Majo changed expression.' })).toBeVisible();
  expect(await celebrate.evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  await page.keyboard.press('Escape'); await expect(gallery).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'View achievements', exact: true })).toBeFocused();
});
for (const lang of ['id','en']) test('generated mascot poses replay their CSS response and keep focus: ' + lang, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?lang=' + lang + '&motion=on');
  await page.getByRole('button', { name: lang === 'en' ? 'View achievements' : 'Lihat pencapaian', exact: true }).click();
  await page.getByRole('button', { name: lang === 'en' ? 'Meet Majo’s expressions' : 'Kenali ekspresi Majo', exact: true }).click();
  const pose = page.getByRole('button', { name: lang === 'en' ? 'Celebrate' : 'Merayakan', exact: true });
  await pose.focus(); await page.keyboard.press('Enter');
  await expect(pose).toBeFocused();
  const figure = pose.locator('.majo-figure');
  await expect(figure).toHaveCSS('animation-duration', '0.7s');
  await expect(figure).toHaveCSS('animation-timing-function', 'ease-out');
  await figure.evaluate(el => el.getAnimations().forEach(animation => animation.finish()));
  await page.keyboard.press('Enter');
  expect(await figure.evaluate(el => el.getAnimations().some(animation => animation.playState === 'running'))).toBe(true);
  await expect(pose).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: lang === 'en' ? 'Majo changed expression.' : 'Majo mengganti ekspresinya.' })).toHaveCount(1);
});
test('Home greeting retains legacy CSS timing without moving keyboard focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?lang=en&motion=on');
  const greet = page.getByRole('button', { name: 'Say hello to Majo', exact: true });
  await expect(greet.locator('.home-mascot')).toHaveCSS('animation-duration', '3.2s');
  await greet.focus(); await page.keyboard.press('Space');
  await expect(greet).toBeFocused();
  await expect(greet.locator('.home-mascot')).toHaveCSS('animation-duration', '0.9s');
  await expect(page.locator('.home-bubble')).toHaveCSS('animation-duration', '0.65s');
  await expect(page.getByRole('status').filter({ hasText: 'Even a small step counts.' })).toBeVisible();
});
