import { setMotionCookie } from './fixtures/motion';
import { expect } from '@playwright/test';
import { test, signInStudent } from './fixtures/clerk-mock/fixtures';

for (const lang of ['en'] as const)
  for (const width of [390, 1440]) {
    test(`signed-in navigation, Guide and account-menu keyboard focus: ${width}-${lang}`, async ({
      page,
      studentA,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await setMotionCookie(page, 'off');
      await signInStudent(page, studentA, lang, `/?lang=${lang}`);
      const account = page.getByRole('button', { name: 'Account menu', exact: true });
      await expect(page.getByRole('link', { name: 'My plans', exact: true })).toBeVisible();
      const guide = page
        .getByRole('button', { name: 'Guide', exact: true })
        .filter({ visible: true });
      await guide.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { name: 'Quick guide', exact: true })).toBeFocused();
      await expect(dialog.locator('ol > li')).toHaveCount(4);
      await expect(dialog).toContainText('saved on the server');
      expect(await dialog.evaluate((element) => getComputedStyle(element).animationName)).toBe(
        'none',
      );
      await page.keyboard.press('Escape');
      await expect(guide).toBeFocused();
      await guide.click();
      await dialog.getByRole('link', { name: 'Continue journey', exact: true }).click();
      await expect(page).toHaveURL(/\/profile/);
      await expect(dialog).toHaveCount(0);
      await account.focus();
      await page.keyboard.press('Enter');
      await expect(dialog.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(account).toBeFocused();
      await account.click();
      await dialog.getByRole('link', { name: 'Settings', exact: true }).click();
      await expect(page).toHaveURL(/\/settings/);
      await expect(page.getByRole('form', { name: 'Preferences', exact: true })).toBeVisible();
      for (const [name, path] of [
        ['Explore', '/explore'],
        ['Calendar', '/calendar'],
        ['Plans', '/plans'],
        ['Support', '/support'],
        ['My journey', '/'],
      ] as const) {
        const link = page.getByRole('link', { name, exact: true }).filter({ visible: true });
        await link.click();
        await expect(link).toHaveAttribute('aria-current', 'page');
        expect(new URL(page.url()).pathname).toBe(path);
        await expect(account).toBeVisible();
        await expect(page.getByRole('button', { name: 'Get started', exact: true })).toHaveCount(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await account.click();
      await dialog.getByRole('button', { name: 'Sign out', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'My plans', exact: true })).toHaveCount(0);
    });
  }

for (const lang of ['en'] as const)
  test(`signed-in Guide retries a failed private read without losing keyboard access: ${lang}`, async ({
    page,
    studentA,
  }) => {
    await page.route('**/_serverFn/**', (route) =>
      route.request().method() === 'GET' &&
      decodeURIComponent(route.request().url()).includes('initiatingSessionId')
        ? route.abort('failed')
        : route.continue(),
    );
    await signInStudent(page, studentA, lang, `/?lang=${lang}`);
    const guide = page
      .getByRole('button', { name: 'Guide', exact: true })
      .filter({ visible: true });
    await guide.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('alert')).toHaveText('Could not load plans.');
    await expect(
      dialog.getByRole('button', { name: 'Continue journey', exact: true }),
    ).toBeDisabled();
    await page.unroute('**/_serverFn/**');
    const retry = dialog.getByRole('button', { name: 'Try again', exact: true });
    await retry.focus();
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    await dialog.getByRole('link', { name: 'Continue journey', exact: true }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
