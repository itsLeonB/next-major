import { setMotionCookie } from './fixtures/motion';
import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

for (const lang of ['en']) {
  for (const width of [390, 1440])
    for (const reduced of ['device', 'app'] as const) {
      test(`login and Plans responsive/focus/motion: ${lang}-${width}-${reduced}`, async ({
        page,
      }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({
          reducedMotion: reduced === 'device' ? 'reduce' : 'no-preference',
        });
        await setMotionCookie(page, reduced === 'app' ? 'off' : 'on');
        await page.goto(`/plans?lang=${lang}`);
        const login = page.getByRole('button', { name: 'Sign in', exact: true });
        await login.focus();
        await page.keyboard.press('Enter');
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveCSS('animation-name', 'none');
        const close = dialog.getByRole('button', { name: 'Close', exact: true });
        await close.focus();
        await page.keyboard.press('Enter');
        await expect(dialog).toHaveCount(0);
        await expect(login).toBeFocused();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await login.click();
        await page.screenshot({
          path: info.outputPath(`login-${lang}-${width}-${reduced}.png`),
          fullPage: true,
        });
      });
    }
  test(
    'saving requires login, preserves the Catalog and restores focus: ' + lang,
    async ({ page }) => {
      await page.goto('/explore?lang=' + lang);
      const save = page.getByRole('button', {
        name: 'Save ' + 'ADB–Japan Scholarship Program',
        exact: true,
      });
      await save.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('Sign in with an email code');
      if (process.env.VITE_CLERK_PUBLISHABLE_KEY) {
        await expect(dialog.getByRole('textbox', { name: 'Email', exact: true })).toBeVisible();
      } else {
        await expect(dialog.getByRole('textbox', { name: 'Email', exact: true })).toHaveCount(0);
        await expect(dialog).toContainText('Sign-in is not configured');
      }
      await page.keyboard.press('Escape');
      await expect(save).toBeFocused();
      await expect(
        page.getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true }),
      ).toBeVisible();
    },
  );

  test('Plans entry point stays private and has no-store HTML: ' + lang, async ({ page }) => {
    const response = await page.goto('/plans?lang=' + lang);
    expect(response?.headers()['cache-control']).toContain('private');
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByRole('heading', { name: 'My plans', exact: true })).toBeVisible();
    await expect(page.getByText('Sign in to see your saved plans.', { exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
  });
}
