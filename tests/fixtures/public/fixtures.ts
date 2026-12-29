import { test as base, expect, type Page, type BrowserContext } from '@playwright/test';
import { sql, publish } from './control';
import { guardApiRequests, installBrowserGuards } from './network';
export { expect, sql };
const origin = () => `http://127.0.0.1:${process.env.NEXTMAJOR_NORMAL_PORT || 4398}`;
export async function catalogReady(page: Page) {
  // The SSR buttons are visible but none is in the tab order until hydration.
  const types = page.getByRole('group', { name: /^(Opportunity type|Jenis peluang)$/ });
  await expect(types.getByRole('button').first()).toHaveAttribute('tabindex', '0');
}
export const test = base.extend<{
  managedPublication: typeof publish;
  resetPrivate: void;
  networkGuard: void;
}>({
  request: async ({ request }, use) => {
    let denied = 0;
    guardApiRequests(request, origin(), new Set([origin()]), () => {
      denied++;
    });
    try {
      await use(request);
    } finally {
      expect(denied, 'API external attempts').toBe(0);
    }
  },
  browser: async ({ browser }, use) => {
    let denied = 0;
    const contexts = new Set<BrowserContext>();
    const original = browser.newContext.bind(browser);
    browser.newContext = async (options) => {
      const context = await original({
        baseURL: origin(),
        locale: 'en-GB',
        deviceScaleFactor: 1,
        ...options,
        serviceWorkers: 'block',
      });
      contexts.add(context);
      await installBrowserGuards(context, origin(), () => {
        denied++;
      });
      return context;
    };
    try {
      await use(browser);
    } finally {
      browser.newContext = original;
      await Promise.all([...contexts].map((context) => context.close()));
      expect(denied, 'Browser external attempts').toBe(0);
    }
  },
  resetPrivate: [
    async ({}, use) => {
      for (const table of [
        'personal_events',
        'tasks',
        'study_profiles',
        'student_preferences',
        'plans',
        'awards',
      ])
        await sql(`DELETE FROM ${table}`);
      await use();
    },
    { auto: true },
  ],
  networkGuard: [
    async ({ browser }, use) => {
      void browser;
      await use();
    },
    { auto: true },
  ],
  managedPublication: async ({}, use) => {
    await publish('restore');
    try {
      await use(publish);
    } finally {
      await publish('restore');
    }
  },
});
export async function chooseDestination(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Destination', exact: true }).fill(name);
  await page.getByRole('option', { name, exact: true }).click();
}
