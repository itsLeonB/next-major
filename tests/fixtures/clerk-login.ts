import { expect, type Page } from '@playwright/test';

export const verificationCode = '424242';

export async function signOutStudent(page: Page) {
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
}

export async function submitEmailCode(page: Page, email: string, language: string) {
  const en = language === 'en';
  await page.getByRole('button', { name: en ? 'Get started' : 'Mulai', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await dialog.getByRole('button', { name: en ? 'Send email code' : 'Kirim kode email', exact: true }).click();
  await dialog.getByRole('textbox', { name: en ? 'Verification code' : 'Kode verifikasi', exact: true }).fill(verificationCode);
  await dialog.getByRole('button', { name: en ? 'Verify code' : 'Verifikasi kode', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
