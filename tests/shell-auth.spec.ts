import { expect } from '@playwright/test';
import { test, signInStudent } from './fixtures/clerk-mock/fixtures';

for (const lang of ['id','en'] as const) for (const width of [390,1440]) {
  test(`signed-in navigation, Guide and account-menu keyboard focus: ${width}-${lang}`, async ({ page,studentA }) => {
    const en = lang === 'en';
    await page.setViewportSize({ width,height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await signInStudent(page,studentA,lang,`/?lang=${lang}&motion=off`);
    const account = page.getByRole('button',{ name: en ? 'Account menu' : 'Menu akun',exact: true });
    await expect(page.getByRole('link',{ name: en ? 'My plans' : 'Rencanaku',exact: true })).toBeVisible();
    const guide = page.getByRole('button',{ name: en ? 'Guide' : 'Panduan',exact: true }).filter({ visible: true });
    await guide.focus(); await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading',{ name: en ? 'Quick guide' : 'Panduan singkat',exact: true })).toBeFocused();
    await expect(dialog.locator('ol > li')).toHaveCount(4);
    await expect(dialog).toContainText(en ? 'saved on the server' : 'tersimpan di server');
    expect(await dialog.evaluate(element => getComputedStyle(element).animationName)).toBe('none');
    await page.keyboard.press('Escape'); await expect(guide).toBeFocused();
    await guide.click();
    await dialog.getByRole('link',{ name: en ? 'Continue journey' : 'Lanjutkan perjalanan',exact: true }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(dialog).toHaveCount(0);
    await account.focus(); await page.keyboard.press('Enter');
    await expect(dialog.getByRole('button',{ name: en ? 'Sign out' : 'Keluar',exact: true })).toBeVisible();
    await page.keyboard.press('Escape'); await expect(account).toBeFocused();
    await account.click();
    await dialog.getByRole('link',{ name: en ? 'Settings' : 'Pengaturan',exact: true }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole('form',{ name: en ? 'Preferences' : 'Kenyamanan',exact: true })).toBeVisible();
    for (const [name,path] of [[en ? 'Explore' : 'Jelajahi','/explore'],[en ? 'Calendar' : 'Kalender','/calendar'],[en ? 'Plans' : 'Rencana','/plans'],['Traktir','/support'],[en ? 'My journey' : 'Perjalananku','/']] as const) {
      const link = page.getByRole('link',{ name,exact: true }).filter({ visible: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current','page');
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(account).toBeVisible();
      await expect(page.getByRole('button',{ name: en ? 'Get started' : 'Mulai',exact: true })).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await account.click();
    await dialog.getByRole('button',{ name: en ? 'Sign out' : 'Keluar',exact: true }).click();
    await expect(page.getByRole('button',{ name: en ? 'Get started' : 'Mulai',exact: true })).toBeVisible();
    await expect(page.getByRole('link',{ name: en ? 'My plans' : 'Rencanaku',exact: true })).toHaveCount(0);
  });
}

for (const lang of ['id','en'] as const) test(`signed-in Guide retries a failed private read without losing keyboard access: ${lang}`, async ({ page,studentA }) => {
  const en = lang === 'en';
  await page.route('**/_serverFn/**',route => route.request().method() === 'GET' && decodeURIComponent(route.request().url()).includes('initiatingSessionId') ? route.abort('failed') : route.continue());
  await signInStudent(page,studentA,lang,`/?lang=${lang}`);
  const guide = page.getByRole('button',{ name: en ? 'Guide' : 'Panduan',exact: true }).filter({ visible: true });
  await guide.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toHaveText(en ? 'Could not load plans.' : 'Rencana tidak dapat dimuat.');
  await expect(dialog.getByRole('button',{ name: en ? 'Continue journey' : 'Lanjutkan perjalanan',exact: true })).toBeDisabled();
  await page.unroute('**/_serverFn/**');
  const retry = dialog.getByRole('button',{ name: en ? 'Try again' : 'Coba lagi',exact: true });
  await retry.focus(); await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await dialog.getByRole('link',{ name: en ? 'Continue journey' : 'Lanjutkan perjalanan',exact: true }).click();
  await expect(page).toHaveURL(/\/profile/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
