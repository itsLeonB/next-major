import { expect, type Page } from '@playwright/test';
import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';
import { test } from './fixtures/clerk-real/fixtures';
import { signOutStudent, submitEmailCode, verificationCode } from './fixtures/clerk-login';
import { readServerFnError } from './fixtures/server-fn-response';

async function login(page: Page, email: string) {
  await setupClerkTestingToken({ page });
  await page.goto('/explore?lang=en');
  await clerk.loaded({ page });
  await submitEmailCode(page, email);
}

async function privateAccess(page: Page) {
  await expect.poll(() => page.evaluate(() => Boolean(window.Clerk.session?.id))).toBe(true);
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
  const read = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/_serverFn/') &&
      decodeURIComponent(response.url()).includes('initiatingSessionId'),
  );
  await page.goto('/plans?lang=en');
  const response = await read;
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toContain('private');
  expect(response.headers()['cache-control']).toContain('no-store');
  await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
  return response.url();
}

test('fresh visible signup verifies email and grants private access', async ({
  page,
  accounts,
}) => {
  const { signup } = accounts;
  await setupClerkTestingToken({ page });
  await page.goto('/explore?lang=en');
  await clerk.loaded({ page });
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(
    dialog.getByRole('button', { name: 'Have an account? Sign in', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(signup.email);
  await dialog.getByRole('button', { name: 'Send email code', exact: true }).click();
  await dialog
    .getByRole('textbox', { name: 'Verification code', exact: true })
    .fill(verificationCode);
  await signup.track();
  await dialog.getByRole('button', { name: 'Verify code', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await privateAccess(page);
});

test('existing Student email-code login grants private server access', async ({
  page,
  studentA,
}) => {
  await login(page, studentA);
  await privateAccess(page);
});

test('UI sign-out makes a fresh private RPC return 401 and no-store', async ({
  page,
  context,
  studentA,
}) => {
  await login(page, studentA);
  const url = await privateAccess(page);
  await signOutStudent(page);
  // The UI can change before Clerk removes the browser cookie.
  await expect
    .poll(async () =>
      (await context.cookies(page.url())).some(
        (cookie) => cookie.name === '__session' && cookie.value,
      ),
    )
    .toBe(false);
  const denied = await context.request.get(url, {
    headers: { 'x-tsr-serverfn': 'true', origin: new URL(page.url()).origin },
  });
  expect(denied.status()).toBe(401);
  expect(denied.headers()['cache-control']).toContain('private');
  expect(denied.headers()['cache-control']).toContain('no-store');
  expect((await readServerFnError(denied)).message).toBe('Sign in required');
});
