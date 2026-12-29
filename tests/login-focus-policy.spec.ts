import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

for (const lang of ['en'] as const) {
  test(`top-level login keeps its initial and return focus policy: ${lang}`, async ({ page }) => {
    await page.goto(`/plans?lang=${lang}`);
    const opener = page.getByRole('button', { name: 'Sign in', exact: true });
    await opener.click();
    const login = page.getByRole('dialog');
    await expect(login.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(login).toHaveCount(0);
    await expect(opener).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(login.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await login.evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((animation) => animation.finished));
    });
    await page.mouse.click(1, 1);
    await expect(login).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

test.describe('touch login policy', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  for (const lang of ['en'] as const) {
    test(`touch focuses the login popup, including before a nested frame: ${lang}`, async ({
      page,
    }) => {
      await page.clock.install();
      await page.goto(`/plans?lang=${lang}`);
      const opener = page.getByRole('button', { name: 'Sign in', exact: true });
      await opener.tap();
      const login = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });
      await expect(login).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(login).toHaveCount(0);
      await expect(opener).toBeFocused();
      await opener.tap();
      await expect(login).toBeFocused();
      await login.evaluate(async (element) => {
        await Promise.all(element.getAnimations().map((animation) => animation.finished));
      });
      await page.touchscreen.tap(1, 1);
      await expect(login).toHaveCount(0);
      await expect(opener).toBeFocused();
      await page.goto(`/explore?lang=${lang}`);
      await catalogReady(page);
      const detail = page
        .getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true })
        .getByRole('button', { name: 'View details', exact: true });
      await detail.tap();
      const parent = page.getByRole('dialog');
      await expect(
        parent.getByRole('heading', { name: 'ADB–Japan Scholarship Program', exact: true }),
      ).toBeFocused();
      await parent.evaluate(async (element) => {
        await Promise.all(element.getAnimations().map((animation) => animation.finished));
      });
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
      const save = page.getByRole('button', { name: 'Save & start a plan', exact: true });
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
