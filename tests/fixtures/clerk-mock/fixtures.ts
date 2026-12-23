import { test as base, expect, type Page, type BrowserContext } from '@playwright/test';
import { cookieName, principal } from './principal';
import { sql, publish, type PublicationMode } from './control';
import type { FixtureController } from './client';
import { guardApiRequests, installBrowserGuards } from '../public/network';
export { registerOwnedReference } from '../public/network';
export { expect, sql };
export const studentA = 'fixture-student-A';
export const studentB = 'fixture-student-B';
export const studentASecondSession = 'fixture-student-A-second-session';
const handles = {
  [studentA]: 'd56103e14bf84a55bbf930e23800ad00',
  [studentB]: 'bcc3782d9fbc457194a2ca33239e6cab',
  [studentASecondSession]: '62b8a6dc997a493b9c65de292b7dc180',
};
const origin = () => `http://127.0.0.1:${process.env.NEXTMAJOR_FIXTURE_TARGET === 'public' ? process.env.NEXTMAJOR_NORMAL_PORT || 4398 : process.env.NEXTMAJOR_FIXTURE_PORT || 4397}`;
export async function catalogReady(page: Page) {
  // The SSR buttons are visible but none is in the tab order until hydration.
  const types = page.getByRole('group', { name: /^(Opportunity type|Jenis peluang)$/ });
  await expect(types.getByRole('button').first()).toHaveAttribute('tabindex', '0');
}
export async function fixtureLoaded(page: Page) {
  await expect.poll(() => page.evaluate(() => (window as Window & { __nextmajorFixture?: FixtureController }).__nextmajorFixture?.loaded)).toBe(true);
}
export async function currentSessionId(page: Page) {
  await fixtureLoaded(page);
  return page.evaluate(() => window.__nextmajorFixture!.sessionId);
}
export async function activateStudent(page: Page, student: string, _lang = 'en', url?: string) {
  const handle = handles[student as keyof typeof handles];
  if (!handle) throw new Error('Unknown fixture Student');
  if (url) {
    await page.context().addCookies([{ name: cookieName, value: handle, url: origin(), sameSite: 'Strict' }]);
    await page.goto(url);
  }
  await expect.poll(() => page.evaluate(() => Boolean(window.__nextmajorFixture))).toBe(true);
  await page.evaluate(value => window.__nextmajorFixture!.activate(value), handle);
  await expect.poll(() => currentSessionId(page)).toBe(principal(handle).sessionId);
}
export async function fixtureLoading(page: Page) {
  await fixtureLoaded(page);
  await page.evaluate(() => window.__nextmajorFixture!.activate(null, false));
  await expect.poll(() => page.evaluate(() => window.__nextmajorFixture?.loaded)).toBe(false);
}

export const test = base.extend<{ managedPublication: typeof publish; resetPrivate: void; networkGuard: void }>({
  request: async ({ request }, use) => {
    let denied = 0;
    guardApiRequests(request, origin(), new Set([origin()]), () => { denied++; });
    try { await use(request); }
    finally { expect(denied, 'API external attempts').toBe(0); }
  },
  browser: async ({ browser }, use) => {
    let denied = 0;
    const contexts = new Set<BrowserContext>();
    const original = browser.newContext.bind(browser);
    browser.newContext = async options => {
      const context = await original({ baseURL: origin(), locale: 'en-GB', deviceScaleFactor: 1, ...options, serviceWorkers: 'block' });
      contexts.add(context);
      await installBrowserGuards(context, origin(), () => { denied++; });
      return context;
    };
    try { await use(browser); }
    finally {
      browser.newContext = original;
      await Promise.all([...contexts].map(context => context.close()));
      expect(denied, 'Browser external attempts').toBe(0);
    }
  },
  resetPrivate: [async ({}, use, testInfo) => {
    process.env.NEXTMAJOR_FIXTURE_TARGET = testInfo.project.name === 'public' ? 'public' : 'features';
    for (const table of ['personal_events', 'tasks', 'study_profiles', 'student_preferences', 'plans', 'awards']) await sql(`DELETE FROM ${table}`);
    await use();
  }, { auto: true }],
  networkGuard: [async ({ browser }, use) => { void browser; await use(); }, { auto: true }],
  managedPublication: async ({}, use) => {
    await publish('restore');
    try { await use(publish); }
    finally {
      try { await sql('DROP TRIGGER IF EXISTS reject_publication'); }
      finally { await publish('restore'); }
    }
  },
});
