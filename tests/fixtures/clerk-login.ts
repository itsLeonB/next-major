import { expect, type Page } from '@playwright/test';
import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';

export const studentA: string = 'nextmajor-a+clerk_test@example.com';
export const studentB: string = 'nextmajor-b+clerk_test@example.com';
export const verificationCode = '424242';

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
