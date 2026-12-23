import type { Page } from '@playwright/test';
import { test, expect } from './fixtures/public/fixtures';

async function calendarMonth(page: Page, timezoneId: string, month: string) {
  await page.clock.install({ time: new Date('2026-07-01T01:00:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=7');
  await page.getByRole('button', { name: 'This month', exact: true }).click();
  const local = await page.evaluate(() => ({
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    month: String(new Date().getMonth() + 1),
  }));
  expect({ ...local, selectedMonth: await page.getByLabel('Month', { exact: true }).inputValue() })
    .toEqual({ timezoneId, month, selectedMonth: month });
}

for (const [timezoneId, month] of [['America/Los_Angeles', '6'], ['Pacific/Kiritimati', '7']] as const) {
  test.describe(`configured fixture timezone: ${timezoneId}`, () => {
    test.use({ timezoneId });
    test('page factory keeps the configured timezone through Calendar', async ({ page }) => {
      await calendarMonth(page, timezoneId, month);
    });
    test('default context constructor keeps the configured timezone', async ({ browser }) => {
      const context = await browser.newContext();
      try { await calendarMonth(await context.newPage(), timezoneId, month); }
      finally { await context.close(); }
    });
    test('explicit context timezone overrides the configured timezone', async ({ browser }) => {
      const context = await browser.newContext({ timezoneId: 'Pacific/Honolulu' });
      try { await calendarMonth(await context.newPage(), 'Pacific/Honolulu', '6'); }
      finally { await context.close(); }
    });
  });
}

test('default context constructor keeps the suite Jakarta default', async ({ browser }) => {
  const context = await browser.newContext();
  try { await calendarMonth(await context.newPage(), 'Asia/Jakarta', '7'); }
  finally { await context.close(); }
});
