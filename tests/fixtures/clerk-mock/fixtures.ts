import { expect, type Page } from '@playwright/test';
import { test as base } from '../public/fixtures';
import { submitEmailCode } from '../clerk-login';
import { cookieName, principal, students } from './principal';
import { sql } from '../public/control';
export { sql };
export { signOutStudent } from '../clerk-login';

export const test = base.extend<{
  studentA: string;
  studentB: string;
  accounts: { revokeSession(id: string): Promise<void> };
}>({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page),
      reload = page.reload.bind(page);
    page.goto = async (...args) => {
      const response = await goto(...args);
      await currentSessionId(page);
      return response;
    };
    page.reload = async (...args) => {
      const response = await reload(...args);
      await currentSessionId(page);
      return response;
    };
    await use(page);
  },
  studentA: students[0].email,
  studentB: students[1].email,
  accounts: async ({ context }, use) =>
    use({
      async revokeSession(id) {
        const cookie = (await context.cookies()).find((cookie) => cookie.name === cookieName);
        const { sessionId } = principal(cookie?.value);
        if (!sessionId || sessionId !== id) throw Error('Invalid mock session');
        // Revoke at the server, leaving the browser's original cookie on the next request.
        await sql(`INSERT INTO mock_revoked VALUES ('${sessionId}')`);
      },
    }),
});

export async function currentSessionId(page: Page) {
  await page.waitForFunction(() => !!window.__nextmajorFixture);
  return page.evaluate(() => window.__nextmajorFixture!.sessionId);
}

export async function signInStudent(page: Page, email: string, language = 'en', url?: string) {
  if (
    url &&
    page.url() === 'about:blank' &&
    page.context().pages().length === 1 &&
    !(await page.context().cookies()).some((cookie) => cookie.name === cookieName)
  ) {
    const student = students.find((student) => student.email === email);
    if (!student) throw new Error('Unknown mock Student');
    const value = student.handle + crypto.randomUUID();
    // Only initial fixture setup skips login; same-document and cross-tab changes still use the UI.
    await page
      .context()
      .addCookies([
        { name: cookieName, value, url: base.info().project.use.baseURL!, sameSite: 'Strict' },
      ]);
    await page.goto(url);
    await expect.poll(() => currentSessionId(page)).toBe(principal(value).sessionId);
    return;
  }
  if (url) await page.goto(url);
  await currentSessionId(page);
  await submitEmailCode(page, email);
  await expect.poll(() => currentSessionId(page)).toBeTruthy();
}

export async function waitForLatestSession(page: Page, switcher: Page) {
  const session = await currentSessionId(switcher);
  expect(session).toBeTruthy();
  await expect.poll(() => currentSessionId(page)).toBe(session);
  return session;
}
