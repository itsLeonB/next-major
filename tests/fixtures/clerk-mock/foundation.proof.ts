import { test, expect, activateStudent, fixtureLoaded, fixtureLoading, currentSessionId, studentA, studentB, studentASecondSession, sql } from './fixtures';
import { decodeServerFnRequest } from '../server-fn-request';

const saved = (page: import('@playwright/test').Page) => page.getByRole('status').filter({ hasText: 'Saved.' });

test('same-document identity/loading, cross-tab sign-out and distinct A session keep real D1 ownership', async ({ page, context, browser }) => {
  await activateStudent(page, studentA, 'en', '/explore?lang=en');
  const origin = await page.evaluate(() => performance.timeOrigin);
  const aSession = await currentSessionId(page);
  await page.getByRole('button', { name: 'Save MEXT Scholarship', exact: true }).click();
  await expect(saved(page)).toBeVisible();
  expect((await sql("SELECT student_id FROM plans"))[0]!.results).toEqual([{ student_id: 'user_proofA' }]);
  await sql("UPDATE plans SET notes = 'SQL shares the Worker database'");
  const secondContext = await browser.newContext();
  try {
    const second = await secondContext.newPage();
    await activateStudent(second, studentASecondSession, 'en', '/plans?lang=en');
    expect(await currentSessionId(second)).not.toBe(aSession);
    await second.getByRole('link', { name: 'Open plan', exact: true }).click();
    await expect(second.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue('SQL shares the Worker database');
    await second.reload();
    await expect(second.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue('SQL shares the Worker database');
  } finally { await secondContext.close(); }
  await activateStudent(page, studentB);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  await page.getByRole('link', { name: 'Plans', exact: true }).click();
  await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
  await fixtureLoading(page);
  await expect(page.getByRole('article')).toHaveCount(0);
  await activateStudent(page, studentA);
  await expect(page.getByRole('article')).toHaveCount(1);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
  const tab = await context.newPage();
  await tab.goto('/plans?lang=en'); await fixtureLoaded(tab);
  const before = await page.evaluate(() => performance.timeOrigin);
  await tab.getByRole('button', { name: 'Account menu', exact: true }).click();
  await tab.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect.poll(() => currentSessionId(page)).toBeNull();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(before);
});

for (const phase of ['before-send', 'after-response']) test('old callback rejects a changed fixture session: ' + phase, async ({ page }) => {
  await activateStudent(page, studentA, 'en', '/explore?lang=en');
  const before = await page.evaluate(() => performance.timeOrigin);
  let release!: () => void, reached!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const intercepted = new Promise<void>(resolve => { reached = resolve; });
  let status: number | undefined;
  await page.route('**/_serverFn/**', async route => {
    if (route.request().method() !== 'POST' || !route.request().postData()?.includes('opportunityId')) return route.continue();
    expect(decodeServerFnRequest(route.request().postData()!).data.initiatingSessionId).toBe('sess_proofA');
    if (phase === 'after-response') {
      const response = await route.fetch(); status = response.status(); reached(); await gate; await route.fulfill({ response });
    } else { reached(); await gate; await route.continue(); }
  });
  try {
    await page.getByRole('button', { name: 'Save MEXT Scholarship', exact: true }).click(); await intercepted;
    await activateStudent(page, studentB);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(before);
    const response = page.waitForResponse(response => response.request().method() === 'POST');
    release(); const completed = await response;
    expect(completed.status()).toBe(phase === 'before-send' ? 403 : 200);
    if (phase === 'after-response') expect(status).toBe(200);
    await page.getByRole('link', { name: 'Plans', exact: true }).click();
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
    const rows = (await sql('SELECT student_id FROM plans'))[0]!.results;
    expect(rows).toEqual(phase === 'after-response' ? [{ student_id: 'user_proofA' }] : []);
  } finally { release(); }
});

test('public configured login form and nested dialog render without Clerk or browser errors', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/plans?lang=en'); await fixtureLoaded(page);
  const opener = page.getByRole('button', { name: 'Sign in', exact: true });
  await opener.click();
  await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toBeFocused();
  await page.getByRole('textbox', { name: 'Email', exact: true }).fill('fixture@example.invalid');
  await page.getByRole('button', { name: 'Send email code', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Sign-in failed.');
  await expect(page.getByRole('textbox', { name: 'Verification code', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape'); await expect(opener).toBeFocused();
  await page.goto('/explore?lang=en');
  await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: 'View details', exact: true }).click();
  await page.getByRole('button', { name: 'Save & start a plan', exact: true }).click();
  const login = page.getByRole('dialog', { name: 'Sign in with an email code', exact: true });
  await expect(login.getByRole('textbox', { name: 'Email', exact: true })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(login).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('real publisher updates/retires/restores exactly the SQL and UI database', async ({ page, managedPublication: publish }) => {
  await publish('update'); await page.goto('/explore?lang=en');
  await expect(page.getByRole('article', { name: 'Reviewed MEXT', exact: true })).toBeVisible();
  expect((await sql("SELECT active FROM catalog_opportunities WHERE id='mext'"))[0]!.results).toEqual([{ active: 1 }]);
  await publish('retire'); await page.reload();
  await expect(page.getByRole('article', { name: 'Reviewed MEXT', exact: true })).toHaveCount(0);
  expect((await sql("SELECT active FROM catalog_opportunities WHERE id='mext'"))[0]!.results).toEqual([{ active: 0 }]);
  await publish('restore'); await page.reload();
  await expect(page.getByRole('article', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
});
