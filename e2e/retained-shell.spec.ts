import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';

for (const lang of ['id','en']) for (const width of [390,1440]) test(`shared Guide keyboard focus and next action ${width}-${lang}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/?lang=' + lang);
  const guide = page.getByRole('button', { name: lang === 'en' ? 'Guide' : 'Panduan', exact: true }).filter({ visible: true });
  await guide.focus(); await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: lang === 'en' ? 'Quick guide' : 'Panduan singkat', exact: true })).toBeFocused();
  await expect(dialog.locator('ol > li')).toHaveCount(4);
  await expect(dialog).toContainText(lang === 'en' ? 'saved on the server' : 'tersimpan di server');
  await page.keyboard.press('Escape'); await expect(guide).toBeFocused();
  await guide.click();
  await dialog.getByRole('button', { name: lang === 'en' ? 'Close dialog' : 'Tutup dialog', exact: true }).click();
  await expect(guide).toBeFocused();
  await guide.click();
  await dialog.getByRole('link', { name: lang === 'en' ? 'Continue journey' : 'Lanjutkan perjalanan', exact: true }).click();
  await expect(page).toHaveURL(/\/profile/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

for (const lang of ['id','en']) for (const width of [390,1440]) test(`whole guest Passport keeps its mission stamps and rewards ${width}-${lang}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 2400 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=' + lang);
  await page.getByRole('button', { name: lang === 'en' ? 'View achievements' : 'Lihat pencapaian', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText(lang === 'en' ? 'Your next preparation mission' : 'Misi persiapan berikutnya');
  await expect(page.getByRole('dialog')).toContainText('50 XP');
  await expect(page.locator('.catalog-modal-body')).toHaveScreenshot(['retained', `${width}-${lang}-guest-passport.png`]);
});

for (const lang of ['id','en']) test(`localized SSR titles and navigation ${lang}`, async ({ page, request }) => {
  for (const [path, id, en] of [['/','Perjalananku','My journey'],['/explore','Jelajahi','Explore'],['/calendar','Kalender','Calendar'],['/plans','Rencanaku','My plans'],['/plans/not-owned','Rencanaku','My plans'],['/profile','Akun saya','My account'],['/settings','Pengaturan','Settings'],['/support','Traktir','Traktir']]) {
    const title = `${lang === 'en' ? en : id} · NextMajor`;
    expect(await (await request.get(`${path}?lang=${lang}`)).text()).toContain(`<title>${title}</title>`);
    await page.goto(`${path}?lang=${lang}`);
    await expect(page).toHaveTitle(title);
  }
  await page.getByRole('link', { name: lang === 'en' ? 'My journey' : 'Perjalananku', exact: true }).click();
  await expect(page).toHaveTitle(`${lang === 'en' ? 'My journey' : 'Perjalananku'} · NextMajor`);
  await page.getByRole('button', { name: lang === 'en' ? 'Account menu' : 'Menu akun', exact: true }).click();
  await page.getByRole('link', { name: lang === 'en' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English', exact: true }).click();
  await expect(page).toHaveTitle(`${lang === 'en' ? 'Perjalananku' : 'My journey'} · NextMajor`);
});

for (const lang of ['id','en']) test(`Home stage destinations and country gallery ${lang}`, async ({ page }) => {
  await page.goto('/?lang=' + lang);
  const stages = page.getByRole('link').filter({ hasText: lang === 'en' ? 'Choose opportunities' : 'Pilih peluang' });
  await expect(stages).toHaveAttribute('href', /\/explore/);
  await expect(page.getByRole('link').filter({ hasText: lang === 'en' ? 'Prepare applications' : 'Siapkan aplikasi' })).toHaveAttribute('href', /\/plans\?.*status=preparing/);
  await expect(page.getByRole('link').filter({ hasText: lang === 'en' ? 'Record submission' : 'Catat pengiriman' })).toHaveAttribute('href', /\/plans\?.*status=preparing/);
  const countries = page.getByRole('button', { name: lang === 'en' ? 'Explore all destinations' : 'Lihat semua negara', exact: true });
  await countries.click();
  await expect(page.getByRole('dialog')).toContainText(lang === 'en' ? 'One world, many possibilities.' : 'Satu dunia, banyak kemungkinan.');
  await page.keyboard.press('Escape'); await expect(countries).toBeFocused();
  await countries.click();
  await page.getByRole('dialog').getByRole('button').filter({ hasText: lang === 'en' ? 'Japan' : 'Jepang' }).click();
  await expect(page).toHaveURL(/\/explore\?.*country=japan/);
});

for (const lang of ['id','en']) test(`repeated Majo taps replace the visible-message timer and route reentry resets it ${lang}`, async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?lang=' + lang);
  await page.clock.pauseAt(new Date('2026-07-01T05:00:10Z'));
  const message = page.getByRole('status').filter({ hasText: lang === 'en' ? /Majo|right here|small step/ : /Majo|menemani|berarti/ });
  const greet = page.getByRole('button', { name: lang === 'en' ? 'Say hello to Majo' : 'Sapa Majo', exact: true });
  const hello = lang === 'en' ? 'You’ve got this. I’m right here.' : 'Semangat! Aku di sini menemani.';
  const after = lang === 'en' ? 'Even a small step counts.' : 'Langkah kecilmu juga berarti.';
  await greet.click(); await expect(message).toHaveText(hello);
  await page.clock.runFor(2000); await greet.click();
  await page.clock.runFor(1000); await expect(message).toHaveText(hello);
  await page.clock.runFor(1800); await expect(message).toHaveText(after);
  await greet.click(); await page.clock.runFor(1000);
  await page.getByRole('link', { name: lang === 'en' ? 'Explore' : 'Jelajahi', exact: true }).click();
  await expect(page.getByRole('heading', { name: lang === 'en' ? 'Explore opportunities' : 'Jelajahi peluang', exact: true })).toBeVisible();
  await page.clock.runFor(5000);
  await page.getByRole('link', { name: lang === 'en' ? 'My journey' : 'Perjalananku', exact: true }).click();
  await expect(message).toHaveText(lang === 'en' ? 'I’m Majo. Let’s find your next step.' : 'Aku Majo. Yuk, cari langkahmu.');
  await page.clock.runFor(3000);
  await expect(message).not.toHaveText(after);
});

for (const lang of ['id','en']) for (const reduced of ['none','app','device']) test(`main route-entry reveal follows route-only and motion guards: ${lang}-${reduced}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: reduced === 'device' ? 'reduce' : 'no-preference' });
  await page.goto(`/?lang=${lang}&motion=${reduced === 'app' ? 'off' : 'on'}`);
  const main = page.getByRole('main');
  if (reduced === 'none') {
    const observed = page.waitForFunction(() => {
      const animation = document.getElementById('main')?.getAnimations()[0];
      if (!animation) return null;
      animation.pause();
      const effect = animation.effect as KeyframeEffect;
      return { frames: effect.getKeyframes(), timing: effect.getTiming() };
    });
    await page.getByRole('link', { name: lang === 'en' ? 'Explore' : 'Jelajahi', exact: true }).click();
    const motion = await (await observed).jsonValue();
    expect(motion!.frames[0]).toMatchObject({ opacity: '0.65', transform: 'translateY(4px)' });
    expect(motion!.frames[1]).toMatchObject({ opacity: '1', transform: 'none' });
    expect(motion!.timing).toMatchObject({ duration: 220, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    await main.evaluate(el => el.getAnimations().forEach(animation => animation.finish()));
  } else await page.getByRole('link', { name: lang === 'en' ? 'Explore' : 'Jelajahi', exact: true }).click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  expect(await main.evaluate(el => el.getAnimations().length)).toBe(0);
  await page.getByRole('searchbox').fill('MEXT');
  await expect(page.getByRole('article')).toHaveCount(1);
  expect(await main.evaluate(el => el.getAnimations().length)).toBe(0);
});
