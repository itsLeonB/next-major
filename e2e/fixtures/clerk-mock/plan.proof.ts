import { test, expect, type APIResponse, type BrowserContext } from '@playwright/test';
import { decodeServerFnRequest, encodeServerFnRequest } from '../server-fn-request';
import { readServerFnError } from '../server-fn-response';

const origin = `http://127.0.0.1:${process.env.NEXTMAJOR_FIXTURE_PORT || 4397}`;
const normalOrigin = `http://127.0.0.1:${process.env.NEXTMAJOR_NORMAL_PORT || 4398}`;
const handles = { A: 'd56103e14bf84a55bbf930e23800ad00', B: 'bcc3782d9fbc457194a2ca33239e6cab' };
const cookie = 'nextmajor_proof';
const headers = { 'x-tsr-serverfn': 'true', origin, 'content-type': 'application/json' };

function privateHeaders(response: { headers(): Record<string, string> }) {
  expect(response.headers()['cache-control']).toContain('private');
  expect(response.headers()['cache-control']).toContain('no-store');
}
async function privateError(response: APIResponse, status: number, message: string) {
  expect(response.status()).toBe(status);
  privateHeaders(response);
  expect((await readServerFnError(response)).message).toBe(message);
  const text = await response.text();
  expect(text.includes('Synthetic private note'), 'error must not return A notes').toBe(false);
  expect(text.includes('MEXT Scholarship'), 'error must not return A Plan').toBe(false);
}

test('Catalog Plan notes persist, isolate A/B, and clear on fixture sign-out', async ({ browser }) => {
  let denied = 0;
  const contexts: BrowserContext[] = [];
  const create = async (identity?: keyof typeof handles | 'unknown') => {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    contexts.push(context);
    await context.routeWebSocket('**/*', socket => { denied++; socket.close({ code: 1008, reason: 'Proof denies WebSocket egress' }); });
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      denied++;
      return route.abort('blockedbyclient');
    });
    if (identity) await context.addCookies([{ name: cookie, value: identity === 'unknown' ? 'unknown' : handles[identity], url: origin, sameSite: 'Strict' }]);
    return context;
  };
  try {
    const a = await create('A'), b = await create('B'), anonymous = await create(), unknown = await create('unknown');
    const page = await a.newPage(), other = await b.newPage();
    const errors: string[] = [];
    for (const current of [page, other]) {
      current.on('pageerror', () => errors.push('browser error'));
      current.on('console', event => { if (/hydration|did not match/i.test(event.text())) errors.push('hydration error'); });
    }
    await Promise.all([page.goto(origin + '/explore?lang=en'), other.goto(origin + '/plans?lang=en')]);
    await expect(other.getByText('No saved plans yet.', { exact: true })).toBeVisible();
    const saveResponse = page.waitForResponse(response => response.request().method() === 'POST' && Boolean(response.request().postData()?.includes('opportunityId')));
    await page.getByRole('button', { name: 'Save MEXT Scholarship', exact: true }).click();
    const saved = await saveResponse;
    expect(saved.status()).toBe(200);
    privateHeaders(saved);
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.getByRole('link', { name: 'Plans', exact: true }).click();
    const read = page.waitForResponse(response => response.request().method() === 'GET' && response.url().includes('/_serverFn/') && decodeURIComponent(response.url()).includes('planId'));
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    const readResponse = await read, readRequest = readResponse.request();
    expect(new URL(readRequest.url()).origin).toBe(origin);
    expect(readResponse.status()).toBe(200);
    privateHeaders(readResponse);
    await page.getByRole('textbox', { name: 'Notes to yourself', exact: true }).fill('Synthetic private note');
    const write = page.waitForResponse(response => response.request().method() === 'POST' && Boolean(response.request().postData()?.includes('"notes"')));
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    const writeResponse = await write, writeRequest = writeResponse.request();
    expect(new URL(writeRequest.url()).origin).toBe(origin);
    expect(writeResponse.status()).toBe(200);
    privateHeaders(writeResponse);
    await expect(page.getByRole('status').filter({ hasText: 'Notes saved to your account.' })).toBeVisible();
    const reload = await page.reload();
    privateHeaders(reload!);
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue('Synthetic private note');
    const bRead = readRequest.url().replaceAll('sess_proofA', 'sess_proofB');
    await privateError(await b.request.get(bRead, { headers }), 404, 'Plan or opportunity unavailable');
    await privateError(await b.request.get(readRequest.url(), { headers }), 403, 'Account changed');
    const body = decodeServerFnRequest(writeRequest.postData()!);
    body.data.initiatingSessionId = 'sess_proofB';
    body.data.notes = 'B must not overwrite A';
    await privateError(await b.request.post(writeRequest.url(), { headers, data: await encodeServerFnRequest(body) }), 404, 'Plan or opportunity unavailable');
    await privateError(await anonymous.request.get(readRequest.url(), { headers }), 401, 'Sign in required');
    await privateError(await unknown.request.get(readRequest.url(), { headers }), 401, 'Sign in required');
    // Native production validators and CSRF middleware must still reject tampering.
    body.data.studentId = 'forged';
    const invalid = await b.request.post(writeRequest.url(), { headers, data: await encodeServerFnRequest(body) });
    expect((await readServerFnError(invalid)).message).toContain('unrecognized_keys');
    privateHeaders(invalid);
    // A different loopback origin reaches app CSRF checks, not Miniflare's host guard.
    const csrf = await a.request.post(writeRequest.url(), { headers: { ...headers, origin: origin.replace('127.0.0.1', 'localhost') }, data: writeRequest.postData()! });
    expect(csrf.status()).toBe(403);
    expect(await csrf.text()).toBe('Forbidden');
    privateHeaders(csrf);
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue('Synthetic private note');
    await other.reload();
    await expect(other.getByText('No saved plans yet.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await expect(page.getByRole('article')).toHaveCount(1);
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(0);
    expect((await page.content()).includes('Synthetic private note'), 'fixture sign-out must remove private content').toBe(false);
    await privateError(await a.request.get(readRequest.url(), { headers }), 401, 'Sign in required');
    // Same protected RPC, built with the normal SDK: fixture cookie grants nothing.
    await privateError(await b.request.get(readRequest.url().replace(origin, normalOrigin), { headers: { ...headers, origin: normalOrigin } }), 401, 'Sign in required');
    expect(errors).toEqual([]);
    console.log('Proof: Plan persistence; A/B 404; replay 403; anonymous/unknown/signout/normal 401; no-store; schema; CSRF; zero browser egress.');
  } finally {
    await Promise.allSettled(contexts.map(context => context.close()));
    console.log('Proof browser external attempts:', denied);
    expect(denied, 'browser external attempts').toBe(0);
  }
});
