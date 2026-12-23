import { expect, type Page } from '@playwright/test';
import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';

export const verificationCode = '424242';

export async function currentSessionId(page: Page) {
  await clerk.loaded({ page });
  return page.evaluate(() => window.Clerk.session?.id ?? null);
}

// Sign-out propagates across tabs, but Clerk leaves the old tab signed out after a new login.
export async function activateLatestSession(page: Page, switcher: Page) {
  const session = await currentSessionId(switcher);
  expect(session).toBeTruthy();
  await page.evaluate(async () => {
    const client = await window.Clerk.client!.reload();
    if (!client.lastActiveSessionId) throw Error('No active Clerk session after sign-in');
    await window.Clerk.setActive({ session: client.lastActiveSessionId });
  });
  await expect.poll(async () => (await currentSessionId(page)) === session).toBe(true);
  return session;
}

export async function signOutStudent(page: Page) {
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
  // Clerk can hide private UI before it removes the browser session cookie.
  await expect.poll(async () => (await page.context().cookies(page.url())).some(cookie => cookie.name === '__session' && cookie.value)).toBe(false);
}

// Real Clerk development sessions only. Each caller owns its page-readiness checks.
export async function signInStudent(page: Page, email: string, language = 'en', url?: string) {
  await setupClerkTestingToken({ page });
  if (url) await page.goto(url);
  await clerk.loaded({ page });
  const en = language === 'en';
  await page.getByRole('button', { name: en ? 'Get started' : 'Mulai', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await dialog.getByRole('button', { name: en ? 'Send email code' : 'Kirim kode email', exact: true }).click();
  await dialog.getByRole('textbox', { name: en ? 'Verification code' : 'Kode verifikasi', exact: true }).fill(verificationCode);
  await dialog.getByRole('button', { name: en ? 'Verify code' : 'Verifikasi kode', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
