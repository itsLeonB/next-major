import { randomUUID } from 'node:crypto';
import {
  test,
  signInStudent,
  currentSessionId,
  waitForLatestSession,
  signOutStudent as signOut,
} from './fixtures/clerk-mock/fixtures';
import { expect, type APIResponse, type Page, type Request, type Response } from '@playwright/test';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const privateRead = (request: Request) =>
  request.method() === 'GET' &&
  request.url().includes('/_serverFn/') &&
  decodeURIComponent(request.url()).includes('planId');
const notesWrite = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"notes"'));
const headers = (page: Page) => ({
  'x-tsr-serverfn': 'true',
  origin: new URL(page.url()).origin,
  'content-type': 'application/json',
});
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
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
}
async function writeAndReadPlan(page: Page) {
  await page.getByRole('link', { name: 'Explore', exact: true }).click();
  const save = page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true });
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      Boolean(response.request().postData()?.includes('opportunityId')),
  );
  await save.click();
  const response = await saved;
  expect(response.status()).toBe(200);
  noStore(response);
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.getByRole('link', { name: 'Plans', exact: true }).click();
  const card = page
    .getByRole('article')
    .filter({ has: page.getByRole('link', { name: 'Chevening Scholarship', exact: true }) });
  const read = page.waitForResponse((response) => privateRead(response.request()));
  await card.getByRole('link', { name: 'Open plan', exact: true }).click();
  const readResponse = await read;
  expect(readResponse.status()).toBe(200);
  noStore(readResponse);
  const note = 'Session contract ' + randomUUID();
  await page.getByRole('textbox', { name: 'Notes to yourself', exact: true }).fill(note);
  const write = page.waitForResponse((response) => notesWrite(response.request()));
  await page.getByRole('button', { name: 'Save notes', exact: true }).click();
  const writeResponse = await write;
  expect(writeResponse.status()).toBe(200);
  noStore(writeResponse);
  await expect(
    page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue(
    note,
  );
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  return { read: readResponse.request(), write: writeResponse.request(), note };
}

test('mock setup creates fresh sessions and cross-tab changes survive a stale cookie view', async ({
  page,
  browser,
  studentA,
  studentB,
}) => {
  await signInStudent(page, studentA, 'en', '/explore');
  const initial = await currentSessionId(page);
  const other = await browser.newContext();
  try {
    const independent = await other.newPage();
    await signInStudent(independent, studentA, 'en', '/explore');
    expect(await currentSessionId(independent)).not.toBe(initial);
    const switcher = await page.context().newPage();
    await switcher.goto('/explore');
    await currentSessionId(switcher);
    // A session notification can reach this tab before its document.cookie cache updates.
    await page.evaluate(() =>
      Object.defineProperty(document, 'cookie', { configurable: true, get: () => '' }),
    );
    for (const student of [studentB, studentA]) {
      await signOut(switcher);
      await signInStudent(switcher, student);
      await waitForLatestSession(page, switcher);
    }
  } finally {
    await other.close();
  }
});

test('session expiry blocks a previously valid private write', async ({
  page,
  context,
  studentA,
  accounts,
}) => {
  await signInStudent(page, studentA, 'en', '/explore?lang=en');
  const record = await writeAndReadPlan(page);
  const session = decodeServerFnRequest(record.write.postData()!).data.initiatingSessionId;
  await accounts.revokeSession(String(session));
  const read = () => context.request.get(record.read.url(), { headers: headers(page) });
  expect((await read()).status()).toBe(401);
  await rejected(
    await context.request.post(record.write.url(), {
      headers: headers(page),
      data: record.write.postData()!,
    }),
    401,
    'Sign in required',
  );
  await page.reload();
  await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
  expect((await page.content()).includes(record.note)).toBe(false);
});

test('same-document A to B keeps own writes private and rejects foreign and stale requests', async ({
  page,
  context,
  studentA,
  studentB,
}) => {
  await signInStudent(page, studentA, 'en', '/explore?lang=en');
  await signedIn(page);
  const a = await writeAndReadPlan(page);
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  await signOut(page);
  expect((await page.content()).includes(a.note)).toBe(false);
  await signInStudent(page, studentB);
  await signedIn(page);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  expect((await page.content()).includes(a.note)).toBe(false);
  const b = await writeAndReadPlan(page);
  const aSession = decodeServerFnRequest(a.write.postData()!).data.initiatingSessionId;
  const bSession = decodeServerFnRequest(b.write.postData()!).data.initiatingSessionId;
  expect(typeof aSession).toBe('string');
  expect(typeof bSession).toBe('string');
  expect(aSession === bSession).toBe(false);
  const foreignRead = a.read
    .url()
    .replaceAll(encodeURIComponent(String(aSession)), encodeURIComponent(String(bSession)));
  expect(foreignRead === a.read.url()).toBe(false);
  await rejected(
    await context.request.get(foreignRead, { headers: headers(page) }),
    404,
    'Plan or opportunity unavailable',
  );
  await rejected(
    await context.request.get(a.read.url(), { headers: headers(page) }),
    403,
    'Account changed',
  );
  const body = decodeServerFnRequest(a.write.postData()!);
  body.data.initiatingSessionId = bSession;
  await rejected(
    await context.request.post(a.write.url(), {
      headers: headers(page),
      data: await encodeServerFnRequest(body),
    }),
    404,
    'Plan or opportunity unavailable',
  );
  await rejected(
    await context.request.post(a.write.url(), {
      headers: headers(page),
      data: a.write.postData()!,
    }),
    403,
    'Account changed',
  );
});
