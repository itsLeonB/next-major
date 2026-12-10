import { test, expect, type Page, type Request } from '@playwright/test';
import { clerkSetup, setupClerkTestingToken } from '@clerk/testing/playwright';
import { execFileSync } from 'node:child_process';

const publishableKey = process.env.VITE_CLERK_PUBLISHABLE_KEY;
const secretKey = process.env.CLERK_SECRET_KEY;
const studentA = process.env.CLERK_TEST_STUDENT_A;
const studentB = process.env.CLERK_TEST_STUDENT_B;
const available = Boolean(publishableKey && secretKey && studentA && studentB);

test.use({ trace: 'off' }); // Do not store session cookies or testing tokens in traces.
test.describe('real Clerk email-code sessions with local D1', () => {
  test.skip(!available, 'Blocked: VITE_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, CLERK_TEST_STUDENT_A and CLERK_TEST_STUDENT_B are required. No mocked auth.');
  test.beforeAll(async () => {
    expect(Boolean(publishableKey?.startsWith('pk_test_')), 'Development publishable key required').toBe(true);
    expect(Boolean(secretKey?.startsWith('sk_test_')), 'Development secret key required').toBe(true);
    expect(/\+clerk_test[^@]*@/.test(studentA!), 'Controlled A test address required').toBe(true);
    expect(/\+clerk_test[^@]*@/.test(studentB!), 'Controlled B test address required').toBe(true);
    expect(studentA !== studentB, 'Two distinct controlled Students required').toBe(true);
    await clerkSetup({ publishableKey, secretKey });
  });
  test.beforeEach(() => {
    // This worktree's local test database only; never a remote D1 database.
    execFileSync('bunx', ['wrangler', 'd1', 'execute', 'nextmajor-local', '--local', '--command', 'DELETE FROM plans'], { stdio: 'pipe' });
  });

  async function login(page: Page, email: string, lang = 'en') {
    await setupClerkTestingToken({ page });
    await page.goto('/explore?lang=' + lang);
    await page.getByRole('button', { name: lang === 'en' ? 'Get started' : 'Mulai', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(email);
    await dialog.getByRole('button', { name: lang === 'en' ? 'Send email code' : 'Kirim kode email', exact: true }).click();
    await dialog.getByRole('textbox', { name: lang === 'en' ? 'Verification code' : 'Kode verifikasi', exact: true }).fill('424242');
    await dialog.getByRole('button', { name: lang === 'en' ? 'Verify code' : 'Verifikasi kode', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('link', { name: lang === 'en' ? 'My plans' : 'Rencanaku', exact: true })).toBeVisible();
  }
  async function signOut(page: Page) {
    await page.getByRole('button', { name: 'Account menu', exact: true }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
  }
  const save = (page: Page) => page.getByRole('button', { name: 'Save MEXT Scholarship', exact: true });
  const isSave = (request: Request) => request.method() === 'POST' && request.url().includes('/_serverFn/') && Boolean(request.postData()?.includes('opportunityId'));
  async function plans(page: Page) { await page.getByRole('link', { name: 'Plans', exact: true }).click(); }
  const assertEmpty = async (page: Page) => { await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible(); await expect(page.getByRole('article')).toHaveCount(0); };

  for (const lang of ['id', 'en']) for (const width of [390, 1440]) {
    test('email-code login, keyboard and reduced-motion Plans at ' + width + ': ' + lang, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await login(page, studentA!, lang);
      const button = page.getByRole('button', { name: (lang === 'en' ? 'Save ' : 'Simpan ') + 'MEXT Scholarship', exact: true });
      await button.focus(); await page.keyboard.press('Enter');
      await expect(page.getByRole('status').filter({ hasText: lang === 'en' ? 'Saved.' : 'Tersimpan.' })).toBeVisible();
      await page.getByRole('link', { name: lang === 'en' ? 'Plans' : 'Rencana', exact: true }).click();
      await expect(page.getByRole('article')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.reload();
      await expect(page.getByRole('article')).toHaveCount(1);
    });
  }

  test('duplicate confirmed requests create one Plan and another A session reads D1', async ({ page, browser }) => {
    await login(page, studentA!);
    const requestPromise = page.waitForRequest(isSave);
    const responsePromise = page.waitForResponse(response => isSave(response.request()));
    await save(page).click();
    const request = await requestPromise;
    const first = await responsePromise;
    expect(first.headers()['cache-control']).toContain('private');
    expect(first.headers()['cache-control']).toContain('no-store');
    const duplicates = await Promise.all([1, 2].map(() => page.request.post(request.url(), { data: request.postData()!, headers: request.headers() })));
    for (const response of duplicates) { expect(response.ok()).toBe(true); expect(await response.text()).toBe(await first.text()); }
    await plans(page);
    await expect(page.getByRole('article')).toHaveCount(1);
    const second = await browser.newContext();
    try {
      const other = await second.newPage();
      await login(other, studentA!); await plans(other);
      await expect(other.getByRole('article')).toHaveCount(1);
      await expect(other.getByRole('article')).toContainText('MEXT Scholarship');
    } finally { await second.close(); }
  });

  test('B and anonymous direct reads reject A Plan; forged write fields do not grant ownership', async ({ page, browser }) => {
    await login(page, studentA!); await save(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await plans(page);
    const detail = page.waitForRequest(request => request.url().includes('/_serverFn/') && decodeURIComponent(request.url()).includes('planId'));
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    const request = await detail;
    const planPath = new URL(page.url()).pathname;
    const context = await browser.newContext();
    const anonymous = await browser.newContext();
    try {
      const other = await context.newPage(); await login(other, studentB!);
      await other.goto(planPath + '?lang=en');
      await expect(other.getByRole('alert')).toContainText('Plan unavailable');
      const replay = await context.request.get(request.url(), { headers: { 'x-tsr-serverfn': 'true' } });
      expect(replay.ok()).toBe(false); // Captured A session ID cannot bind B's request.
      expect(await replay.text()).not.toContain('MEXT Scholarship');
      expect(replay.headers()['cache-control']).toContain('no-store');
      const currentSession = await other.evaluate(() => window.Clerk.session?.id);
      expect(currentSession).toBeTruthy();
      const ownedRequest = request.url().replace(/sess_[a-zA-Z0-9]+/g, currentSession!);
      const foreign = await context.request.get(ownedRequest, { headers: { 'x-tsr-serverfn': 'true' } });
      expect(foreign.status()).toBe(404); // Valid B session, but A owns the resource.
      expect(await foreign.text()).not.toContain('MEXT Scholarship');
      const guest = await anonymous.request.get(request.url(), { headers: { 'x-tsr-serverfn': 'true' } });
      expect(guest.status()).toBe(401);
      expect(await guest.text()).not.toContain('MEXT Scholarship');
      await other.goto('/explore?lang=en');
      const write = other.waitForRequest(isSave); await save(other).click();
      const ownWrite = await write;
      const body = JSON.parse(ownWrite.postData()!);
      body.data.planId = planPath.split('/').at(-1);
      body.data.studentId = 'another-student';
      const forged = await context.request.post(ownWrite.url(), { data: JSON.stringify(body), headers: ownWrite.headers() });
      expect(forged.ok()).toBe(false);
    } finally { await context.close(); await anonymous.close(); }
  });

  for (const phase of ['before-send', 'after-response']) {
    test('pending A save stays isolated after sign-out and B login: ' + phase, async ({ page, context }) => {
      await login(page, studentA!);
      let release!: () => void;
      const gate = new Promise<void>(resolve => { release = resolve; });
      let reached!: () => void;
      const intercepted = new Promise<void>(resolve => { reached = resolve; });
      let writes = 0;
      page.on('request', request => { if (isSave(request)) writes++; });
      await page.route('**/_serverFn/**', async route => {
        if (!isSave(route.request())) return route.continue();
        if (phase === 'after-response') { const response = await route.fetch(); reached(); await gate; await route.fulfill({ response }); }
        else { reached(); await gate; await route.continue(); }
      });
      try {
        await save(page).click(); await intercepted;
        await expect(page.getByRole('status').filter({ hasText: 'Saving…' })).toBeVisible();
        await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(0);
        await signOut(page);
        // Login on the same document so an old mutation can still finish.
        await setupClerkTestingToken({ page });
        await page.getByRole('button', { name: 'Get started', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox', { name: 'Email', exact: true }).fill(studentB!);
        await dialog.getByRole('button', { name: 'Send email code', exact: true }).click();
        await dialog.getByRole('textbox', { name: 'Verification code', exact: true }).fill('424242');
        await dialog.getByRole('button', { name: 'Verify code', exact: true }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        const completed = page.waitForResponse(response => isSave(response.request()));
        release(); await completed; await plans(page); await assertEmpty(page);
        await context.setOffline(true); await context.setOffline(false);
        await page.reload(); await assertEmpty(page);
        expect(writes).toBe(1);
        expect(await page.content()).not.toContain('Saved to your account.');
      } finally { release(); }
    });
  }

  test('failed save stays unconfirmed and reconnect does not replay it', async ({ page, context }) => {
    await login(page, studentA!);
    let writes = 0;
    await page.route('**/_serverFn/**', route => {
      if (!isSave(route.request())) return route.continue();
      writes++; return route.abort('failed');
    });
    await page.getByRole('searchbox').fill('MEXT');
    await save(page).click();
    await expect(page.getByRole('alert')).toContainText('Not saved.');
    await expect(page.getByRole('searchbox')).toHaveValue('MEXT');
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(0);
    await context.setOffline(true); await context.setOffline(false);
    await plans(page); await assertEmpty(page);
    expect(writes).toBe(1);
  });
});
