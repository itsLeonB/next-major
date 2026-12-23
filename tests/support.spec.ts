import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import id from './reference/support/id-contracts.json' with { type: 'json' };
import en from './reference/support/en-contracts.json' with { type: 'json' };
import presses from './reference/support/presses.json' with { type: 'json' };

for (const lang of ['id','en']) for (const width of [390,1440]) {
  test('public Support keeps source meal choices, amount limits and announcements: ' + width + '-' + lang, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const requests: string[] = [];
    page.on('request', request => { if (request.method() !== 'GET' || request.url().includes('/_serverFn/')) requests.push(request.url()); });
    await page.goto('/support?lang=' + lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(lang === 'en' ? 'A little treat for Majo.' : 'Traktir Majo.');
    const choices = page.getByRole('group', { name: lang === 'en' ? 'Suggested amounts' : 'Pilihan nominal', exact: true });
    const input = page.getByRole('spinbutton', { name: lang === 'en' ? 'Or choose your amount' : 'Atau nominal pilihanmu', exact: true });
    const reference = lang === 'en' ? en : id;
    for (const amount of [25000,15000,50000] as const) {
      const button = choices.getByRole('button', { name: new RegExp((amount / 1000) + '.000') });
      await button.focus(); await page.keyboard.press('Space');
      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute('aria-pressed','true');
      await expect(input).toHaveValue(String(amount));
      await expect(page.getByRole('img', { name: reference[amount].alt!, exact: true })).toBeVisible();
      await expect(page.locator('[aria-live="polite"]').filter({ hasText: reference[amount].caption! })).toHaveText(reference[amount].title! + reference[amount].caption!);
      await expect(page.getByRole('complementary').locator('strong[aria-live="polite"]')).toHaveText(reference[amount].amount!);
    }
    for (const [value, expected] of [['24999','Majo eating instant noodles with a fried egg'],['25000','Majo enjoying a latte'],['49999','Majo enjoying a latte'],['50000','Majo enjoying rice and rendang']]) {
      await input.fill(value!);
      await expect(page.locator('.support-mascot')).toHaveAttribute('alt', lang === 'en' ? expected! : value === '24999' ? 'Majo makan mi instan dengan telur ceplok' : value === '50000' ? 'Majo menikmati nasi rendang' : 'Majo menikmati latte');
      await expect(input).toBeFocused();
    }
    for (const [value, expected] of [['-5','1000'],['10000001','10000000'],['15000.9','15000'],['','1000']]) {
      await input.fill(value!); await input.press('Tab');
      await expect(input).toHaveValue(expected!);
      await expect(page.getByRole('status').filter({ hasText: lang === 'en' ? 'Amount adjusted' : 'Nominal disesuaikan' })).toBeVisible();
    }
    await input.fill('-5'); await input.press('Enter');
    await expect(input).toHaveValue('1000');
    await expect(input).toBeFocused();
    await input.fill('25000'); await input.press('Tab');
    await expect(page.getByRole('status').filter({ hasText: lang === 'en' ? 'Amount adjusted' : 'Nominal disesuaikan' })).toHaveCount(0);
    await expect(page.getByRole('main')).toContainText(lang === 'en' ? 'Every feature and XP reward stays the same' : 'Semua fitur dan XP tetap sama');
    await expect(page.getByRole('region', { name: lang === 'en' ? 'What your support helps with' : 'Yang kamu bantu', exact: true }).getByRole('listitem')).toHaveCount(3);
    expect(requests).toEqual([]);
    expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
  test('Support demo dialog keeps keyboard entry, containment and close focus: ' + width + '-' + lang, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/support?lang=' + lang);
    const trigger = page.getByRole('button', { name: lang === 'en' ? 'About this demo QR' : 'Tentang QR demo ini', exact: true });
    for (const close of ['escape','button','backdrop']) {
      await trigger.focus(); await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: lang === 'en' ? 'Demo QR, no transaction' : 'QR demo, tanpa transaksi', exact: true });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('heading')).toBeFocused();
      await expect(dialog).toContainText('NEXTMAJOR DEMO - NO PAYMENT');
      await expect(dialog).toContainText(lang === 'en' ? 'It has no recipient account, payment instruction, or transaction amount.' : 'Tidak ada rekening penerima, instruksi pembayaran, atau nominal transaksi di dalamnya.');
      for (const name of [lang === 'en' ? 'Close dialog' : 'Tutup dialog', lang === 'en' ? 'Got it' : 'Mengerti', lang === 'en' ? 'Close dialog' : 'Tutup dialog', lang === 'en' ? 'Got it' : 'Mengerti']) {
        await page.keyboard.press('Tab');
        await expect(dialog.getByRole('button', { name, exact: true })).toBeFocused();
      }
      if (close === 'escape') await page.keyboard.press('Escape');
      else if (close === 'button') await dialog.getByRole('button', { name: lang === 'en' ? 'Got it' : 'Mengerti', exact: true }).click();
      else await page.locator('[data-slot="dialog-overlay"]').click({ position: { x: 1, y: 1 } });
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await trigger.click();
      await page.getByRole('button', { name: lang === 'en' ? 'Close dialog' : 'Tutup dialog', exact: true }).click();
      await expect(trigger).toBeFocused();
    }
  });
}
for (const lang of ['id','en']) for (const source of ['device','app','neither']) test('Support motion and feedback respect independent preferences: ' + lang + '-' + source, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: source === 'device' ? 'reduce' : 'no-preference' });
  await page.goto(`/support?lang=${lang}&motion=${source === 'app' ? 'off' : 'on'}`);
  const choices = page.getByRole('group', { name: lang === 'en' ? 'Suggested amounts' : 'Pilihan nominal', exact: true });
  const image = page.locator('.support-mascot');
  for (const [amount, meal] of [[25000,'coffee'],[15000,'noodles'],[50000,'rendang']] as const) {
    const button = choices.getByRole('button', { name: new RegExp((amount / 1000) + '.000') });
    await button.focus(); await page.keyboard.press('Enter');
    await expect(button).toBeFocused();
    await expect(image).toHaveAttribute('data-meal',meal);
    if (source === 'neither') {
      await expect(image).toHaveCSS('animation-duration','3.2s');
      await expect(image).toHaveCSS('animation-timing-function','ease-in-out');
      expect(await image.evaluate(el => el.getAnimations().some(animation => animation.playState === 'running'))).toBe(true);
      await image.evaluate(el => el.getAnimations().forEach(animation => animation.finish()));
      await page.keyboard.press('Enter');
      expect(await image.evaluate(el => el.getAnimations().some(animation => animation.playState === 'running'))).toBe(true);
    } else expect(await image.evaluate(el => el.getAnimations().length)).toBe(0);
    await expect(page.locator('.coffee-note')).not.toBeEmpty();
  }
  const input = page.getByRole('spinbutton');
  await input.fill('51000');
  if (source === 'neither') {
    await image.evaluate(el => el.getAnimations().forEach(animation => animation.finish()));
    await input.fill('52000');
    expect(await image.evaluate(el => el.getAnimations().every(animation => animation.playState === 'finished'))).toBe(true);
    await input.fill('24000');
    expect(await image.evaluate(el => el.getAnimations().some(animation => animation.playState === 'running'))).toBe(true);
  }
});
for (const source of ['neither','app','device'] as const) test('Support amount presses retain source feedback and transition timing: ' + source, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: source === 'device' ? 'reduce' : 'no-preference' });
  await page.goto('/support?lang=en&motion=' + (source === 'app' ? 'off' : 'on'));
  const button = page.getByRole('group', { name: 'Suggested amounts', exact: true }).getByRole('button', { name: /25.000/ });
  await button.hover(); await page.mouse.down();
  const expected = presses[source];
  await expect(button).toHaveCSS('transform', expected.transform);
  await expect(button).toHaveCSS('background-color', expected.background);
  await expect(button).toHaveCSS('color', expected.color);
  const timing = await button.evaluate(el => { const style = getComputedStyle(el); return { duration: style.transitionDuration.split(',')[0], easing: style.transitionTimingFunction.match(/cubic-bezier\([^)]+\)|[^,]+/)?.[0], properties: style.transitionProperty }; });
  expect(timing).toEqual({ duration: expected.duration, easing: expected.easing, properties: expected.properties });
  await page.mouse.up();
  await expect(button).toHaveAttribute('aria-pressed','true');
});
for (const width of [390,1440]) test('public navigation keeps Support and applies motion without guest writes: ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/?lang=en&motion=on');
  await page.getByRole('link', { name: 'Traktir', exact: false }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/support\?/);
  await expect(page.getByRole('link', { name: 'Traktir', exact: false }).filter({ visible: true })).toHaveAttribute('aria-current','page');
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Reduce motion', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('group', { name: 'Suggested amounts', exact: true }).getByRole('button', { name: /50.000/ }).click();
  expect(await page.locator('.support-mascot').evaluate(el => el.getAnimations().length)).toBe(0);
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('link', { name: 'Ganti ke Bahasa Indonesia', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Traktir Majo.');
  await expect(page.getByRole('spinbutton')).toHaveValue('50000');
  expect(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }))).toEqual({ local: 0, session: 0 });
});
for (const lang of ['id','en']) test('obsolete public website sharing becomes absence contracts across maintained routes: ' + lang, async ({ page }) => {
  const effects: string[] = [];
  page.on('request', request => { if (/wa\.me|t\.me\/share|intent\/(tweet|post)|mailto:\?subject=NextMajor/.test(request.url())) effects.push(request.url()); });
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'share',{ configurable:true, value:() => { throw new Error('Public sharing must not run'); } });
    Object.defineProperty(navigator,'clipboard',{ configurable:true, value:{ writeText:() => { throw new Error('Public website copying must not run'); } } });
  });
  const absent = async () => {
    await expect(page.getByRole('button', { name: /Share|Bagikan|Copy link|Salin tautan/i, includeHidden: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Share|Bagikan|WhatsApp|Telegram|Threads|Email NextMajor/i, includeHidden: true })).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: /NextMajor link|Tautan NextMajor|share/i, includeHidden: true })).toHaveCount(0);
    await expect(page.getByText(/There’s room for a friend|Ajak temanmu|Share a place to find|Bagikan tempat untuk/)).toHaveCount(0);
    await expect(page.getByRole('main', { includeHidden: true })).not.toContainText(/JSON|ChatGPT|payment successful|payment verified|Aku Sudah Traktir/i);
  };
  for (const route of ['/','/explore','/calendar','/plans','/plans/not-a-plan','/profile','/settings','/support']) {
    await page.goto(route + '?lang=' + lang);
    await expect(page.getByRole('main')).not.toBeEmpty();
    await absent();
    await page.getByRole('button', { name: lang === 'en' ? 'Account menu' : 'Menu akun', exact: true }).click();
    await absent();
    await page.keyboard.press('Escape');
  }
  expect(effects).toEqual([]);
});
