import { test, expect } from '@playwright/test';
import { clerkSetup, setupClerkTestingToken } from '@clerk/testing/playwright';

const { VITE_CLERK_PUBLISHABLE_KEY: publishableKey, CLERK_SECRET_KEY: secretKey, CLERK_TEST_STUDENT_A: student } = process.env;
test.use({ trace: 'off' });
test.describe('owner-deferred real-session Support preferences', () => {
  test.skip(!publishableKey || !secretKey || !student, 'OWNER-DEFERRED: real development Clerk keys and a controlled email-code test Student are required. Public Support has no auth prerequisite. No fake sessions.');
  test.beforeAll(async () => {
    expect(publishableKey?.startsWith('pk_test_')).toBe(true);
    expect(secretKey?.startsWith('sk_test_')).toBe(true);
    expect(/\+clerk_test[^@]*@/.test(student!)).toBe(true);
    await clerkSetup({ publishableKey, secretKey });
  });
  test('Support applies confirmed saved motion after reload, independently of device motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await setupClerkTestingToken({ page });
    await page.goto('/support?lang=en');
    await page.getByRole('button', { name: 'Get started', exact: true }).click();
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(student!);
    await page.getByRole('button', { name: 'Send email code', exact: true }).click();
    await page.getByRole('textbox', { name: 'Verification code', exact: true }).fill('424242');
    await page.getByRole('button', { name: 'Verify code', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto('/settings?lang=en');
    const language = page.getByRole('combobox', { name: /Display language|Bahasa tampilan/ });
    await language.selectOption('en');
    await page.getByRole('checkbox', { name: /Reduce motion|Kurangi animasi/ }).check();
    await page.getByRole('button', { name: /Save preferences|Simpan pengaturan/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' })).toBeVisible();
    await page.goto('/support?lang=en&motion=on');
    await expect(page.locator('body')).toHaveAttribute('data-motion','off');
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-motion','off');
    const treat = page.getByRole('group', { name: 'Suggested amounts', exact: true }).getByRole('button', { name: /50.000/ });
    await treat.click();
    expect(await page.locator('.support-mascot').evaluate(el => el.getAnimations().length)).toBe(0);
    await expect(page.locator('.coffee-note')).toContainText('Rendang hits different.');
    await page.goto('/settings?lang=en');
    await page.getByRole('checkbox', { name: 'Reduce motion', exact: true }).uncheck();
    await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' })).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/support?lang=en');
    await expect(page.locator('body')).toHaveAttribute('data-motion','on');
    await page.getByRole('group', { name: 'Suggested amounts', exact: true }).getByRole('button', { name: /15.000/ }).click();
    expect(await page.locator('.support-mascot').evaluate(el => el.getAnimations().length)).toBe(0);
    await expect(page.locator('.coffee-note')).toContainText('Instant noodles. Instant mood boost.');
  });
});
