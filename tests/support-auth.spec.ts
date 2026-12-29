import { setMotionCookie } from './fixtures/motion';
import { expect } from '@playwright/test';
import { test, signInStudent } from './fixtures/clerk-mock/fixtures';

test.use({ trace: 'off' });
test.describe('mock Clerk Support preferences', () => {
  for (const lang of ['en'] as const)
    test(`failed motion save keeps choices and Support changes only after retry: ${lang}`, async ({
      page,
      studentA,
    }) => {
      await setMotionCookie(page, 'on');
      await signInStudent(page, studentA, lang, `/support?lang=${lang}`);
      await setMotionCookie(page, 'on');
      await page.goto(`/settings?lang=${lang}`);
      const motion = page.getByRole('checkbox', { name: /^Reduce motion\b/ });
      await motion.check();
      await page.route('**/_serverFn/**', (route) =>
        route.request().method() === 'POST' && route.request().postData()?.includes('reducedMotion')
          ? route.abort('failed')
          : route.continue(),
      );
      const save = page.getByRole('button', { name: 'Save preferences', exact: true });
      await save.click();
      await expect(page.getByRole('alert')).toContainText('Your choices are kept');
      await expect(motion).toBeChecked();
      await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
      await page.unroute('**/_serverFn/**');
      await save.click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' }),
      ).toBeVisible();
      await setMotionCookie(page, 'on');
      await page.goto(`/support?lang=${lang}`);
      await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
      await page.reload();
      await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
      await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
    });
  test('Support applies confirmed saved motion after reload, independently of device motion', async ({
    page,
    studentA,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await signInStudent(page, studentA, 'en', '/support?lang=en');
    await page.goto('/settings?lang=en');
    await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).check();
    await page.getByRole('button', { name: /Save preferences/ }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' }),
    ).toBeVisible();
    await setMotionCookie(page, 'on');
    await page.goto('/support?lang=en');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    const treat = page
      .getByRole('group', { name: 'Suggested amounts', exact: true })
      .getByRole('button', { name: /50.000/ });
    await treat.click();
    expect(await page.locator('.support-mascot').evaluate((el) => el.getAnimations().length)).toBe(
      0,
    );
    await expect(page.locator('.coffee-note')).toContainText('Rendang hits different.');
    await page.goto('/settings?lang=en');
    await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).uncheck();
    await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' }),
    ).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/support?lang=en');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
    await page
      .getByRole('group', { name: 'Suggested amounts', exact: true })
      .getByRole('button', { name: /15.000/ })
      .click();
    expect(await page.locator('.support-mascot').evaluate((el) => el.getAnimations().length)).toBe(
      0,
    );
    await expect(page.locator('.coffee-note')).toContainText(
      'Instant noodles. Instant mood boost.',
    );
  });
});
