import { randomUUID } from 'node:crypto';
import { test, expect, type APIResponse, type Page, type Request, type Response } from '@playwright/test';
import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';
import { signInStudent, studentA, studentB, verificationCode } from './fixtures/clerk-login';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const privateRead = (request: Request) => request.method() === 'GET' && request.url().includes('/_serverFn/') && decodeURIComponent(request.url()).includes('planId');
const notesWrite = (request: Request) => request.method() === 'POST' && request.url().includes('/_serverFn/') && Boolean(request.postData()?.includes('"notes"'));
const headers = (page: Page) => ({ 'x-tsr-serverfn': 'true', origin: new URL(page.url()).origin, 'content-type': 'application/json' });
function noStore(response: APIResponse | Response) {
  expect(response.headers()['cache-control']).toContain('private');
  expect(response.headers()['cache-control']).toContain('no-store');
}
async function rejected(response: APIResponse, status: number, message: string) {
  expect(response.status()).toBe(status);
  noStore(response);
  expect((await readServerFnError(response)).message).toBe(message);
}
async function signedIn(page: Page) {
  await clerk.loaded({ page });
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
}
async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
}
async function writeAndReadPlan(page: Page) {
  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  const save = page.getByRole('button', { name: 'Save MEXT Scholarship', exact: true });
  if (await save.isVisible()) {
    const saved = page.waitForResponse(response => response.request().method() === 'POST' && Boolean(response.request().postData()?.includes('opportunityId')));
    await save.click();
    const response = await saved;
    expect(response.status()).toBe(200); noStore(response);
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Plans', exact: true }).click();
  const card = page.getByRole('article').filter({ has: page.getByRole('link', { name: 'MEXT Scholarship', exact: true }) });
  const read = page.waitForResponse(response => privateRead(response.request()));
  await card.getByRole('link', { name: 'Open plan', exact: true }).click();
  const readResponse = await read;
  expect(readResponse.status()).toBe(200); noStore(readResponse);
  const note = 'Real-auth contract ' + randomUUID();
  await page.getByRole('textbox', { name: 'Notes to yourself', exact: true }).fill(note);
  const write = page.waitForResponse(response => notesWrite(response.request()));
  await page.getByRole('button', { name: 'Save notes', exact: true }).click();
  const writeResponse = await write;
  expect(writeResponse.status()).toBe(200); noStore(writeResponse);
  await expect(page.getByRole('status').filter({ hasText: 'Notes saved to your account.' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue(note);
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  return { read: readResponse.request(), write: writeResponse.request(), note };
}

test.beforeEach(async ({ page }) => {
  const fatal = () => console.error('REAL_AUTH_FATAL_SERVICE');
  page.on('console', message => {
    if (/ClerkAPIResponseError|Failed to load Clerk|Clerk.*(?:network|service|fetch).*error/i.test(message.text())) fatal();
  });
  page.on('response', response => {
    if (new URL(response.url()).host === process.env.CLERK_FAPI && (response.status() === 429 || response.status() >= 500)) fatal();
  });
});

test('fresh visible signup verifies email and persists a private Plan', async ({ page }) => {
  // Future runs create one test-owned account; account deletion needs separate approval.
  const email = `nextmajor-${randomUUID()}+clerk_test@example.com`;
  await setupClerkTestingToken({ page });
  await page.goto('/explore?lang=en');
  await clerk.loaded({ page });
  await page.getByRole('button', { name: 'Get started', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Have an account? Sign in', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
  await dialog.getByRole('button', { name: 'Send email code', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Verification code', exact: true }).fill(verificationCode);
  await dialog.getByRole('button', { name: 'Verify code', exact: true }).click();
  await signedIn(page);
  await expect(dialog).toHaveCount(0);
  await writeAndReadPlan(page);
});

test('existing A visible email-code login grants private server access', async ({ page }) => {
  await signInStudent(page, studentA, 'en', '/explore?lang=en');
  await signedIn(page);
  await writeAndReadPlan(page);
});

test('UI sign-out makes private RPC return 401 and no-store', async ({ page, context }) => {
  await signInStudent(page, studentA, 'en', '/explore?lang=en');
  await signedIn(page);
  const record = await writeAndReadPlan(page);
  await signOut(page);
  await rejected(await context.request.get(record.read.url(), { headers: headers(page) }), 401, 'Sign in required');
  expect((await page.content()).includes(record.note)).toBe(false);
});

test('same-document A to B keeps own writes private and rejects foreign and stale requests', async ({ page, context }) => {
  await signInStudent(page, studentA, 'en', '/explore?lang=en');
  await signedIn(page);
  const a = await writeAndReadPlan(page);
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  await signOut(page);
  await signInStudent(page, studentB);
  await signedIn(page);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  expect((await page.content()).includes(a.note)).toBe(false);
  const b = await writeAndReadPlan(page);
  const aSession = decodeServerFnRequest(a.write.postData()!).data.initiatingSessionId;
  const bSession = decodeServerFnRequest(b.write.postData()!).data.initiatingSessionId;
  expect(typeof aSession).toBe('string'); expect(typeof bSession).toBe('string');
  expect(aSession === bSession).toBe(false);
  const foreignRead = a.read.url().replaceAll(encodeURIComponent(String(aSession)), encodeURIComponent(String(bSession)));
  expect(foreignRead === a.read.url()).toBe(false);
  await rejected(await context.request.get(foreignRead, { headers: headers(page) }), 404, 'Plan or opportunity unavailable');
  await rejected(await context.request.get(a.read.url(), { headers: headers(page) }), 403, 'Account changed');
  const body = decodeServerFnRequest(a.write.postData()!);
  body.data.initiatingSessionId = bSession;
  await rejected(await context.request.post(a.write.url(), { headers: headers(page), data: await encodeServerFnRequest(body) }), 404, 'Plan or opportunity unavailable');
  await rejected(await context.request.post(a.write.url(), { headers: headers(page), data: a.write.postData()! }), 403, 'Account changed');
});
