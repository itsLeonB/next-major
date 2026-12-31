import { chooseOption } from './helpers/select';
import { expect } from '@playwright/test';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { test } from './fixtures/public/fixtures';
import { retryAfterRestore } from './fixtures/public-recovery';

test('Calendar reads the versioned public schedule through a validated GET server function', async ({
  page,
  request,
}) => {
  const marker = 'LPDP 2026 second round';
  await page.goto('/?lang=en');
  await expect(
    page.getByRole('status').filter({ hasText: 'Loading more destinations…' }),
  ).toHaveCount(0);
  const rpc = page.waitForRequest((request) => request.url().includes('/_serverFn/'));
  const response = page.waitForResponse((response) => response.url().includes('/_serverFn/'));
  await page.getByRole('link', { name: 'Calendar', exact: true }).click();
  const sourceURL = new URL((await rpc).url());
  expect((await response).ok()).toBe(true);
  expect(await (await request.get('/calendar?lang=en')).text()).toContain(marker);
  const body = await (
    await request.get(sourceURL.toString(), {
      headers: { 'x-tsr-serverfn': 'true', origin: sourceURL.origin },
    })
  ).text();
  expect(body).toContain(marker);
  for (const key of ['studentId', 'targetDate', 'submissionDate', 'awards', 'tasks', 'plans'])
    expect(body).not.toContain(`"${key}"`);
  const payload = sourceURL.searchParams.get('payload')!;
  expect(payload).toBeTruthy();
  const obsolete = decodeServerFnRequest(payload);
  obsolete.data.language = 'id';
  sourceURL.searchParams.set('payload', await encodeServerFnRequest(obsolete));
  const invalid = await request.get(sourceURL.toString(), {
    headers: { 'x-tsr-serverfn': 'true', origin: sourceURL.origin },
  });
  const rejected = await invalid.text();
  // Start sends function errors in a 200 response envelope; assert validation, not CSRF rejection.
  expect(invalid.status()).not.toBe(403);
  expect(rejected).toContain('"error"');
  expect(rejected).toContain('unrecognized_keys');
  expect(rejected).toContain('language');
  expect(rejected).not.toContain(marker);
  await chooseOption(page.getByLabel('Year', { exact: true }), '2026');
  await chooseOption(page.getByLabel('Month', { exact: true }), 'July');
  await expect(
    page.getByRole('article', { name: 'LPDP — second-round applications', exact: true }),
  ).toContainText(marker);
});

test('Opportunity entry resolves a no-record name from the static Catalog', async ({ page }) => {
  await page.goto('/calendar?lang=en&opportunity=daad-epos');
  await expect(page.getByRole('searchbox')).toHaveValue(
    'Development-Related Postgraduate Courses (EPOS)',
  );
  await expect(page.getByRole('article')).toHaveCount(0);
});

test('public Calendar loading waits for a real pending response', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.goto('/?lang=en');
  await page.route('**/_serverFn/**', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.getByRole('link', { name: 'Calendar', exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Loading calendar', exact: true }),
    ).toHaveAttribute('aria-busy', 'true');
    release();
    await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Loading calendar', exact: true })).toHaveCount(
      0,
    );
  } finally {
    release();
  }
});

test('an incompatible Calendar request fails safely; retry reads the matching release', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.goto('/support');
  await page.route('**/_serverFn/**', async (route) => {
    const url = new URL(route.request().url());
    const payload = decodeServerFnRequest(url.searchParams.get('payload')!);
    payload.data.version = 'obsolete';
    url.searchParams.set('payload', await encodeServerFnRequest(payload));
    await route.continue({ url: url.href });
  });
  await page.getByRole('link', { name: 'Calendar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not load calendar.');
  await expect(page.getByRole('article')).toHaveCount(0);
  await retryAfterRestore(page, 'Try again', () => page.unroute('**/_serverFn/**'));
  await expect(page.getByRole('article').first()).toBeVisible();
});

test('route inputs cannot produce impossible days or unbounded months', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.goto(
    '/calendar?lang=en&year=999999&month=13&day=2026-02-30&country=../outside&kind=private',
  );
  await expect(page.getByLabel('Month', { exact: true })).toHaveText('July');
  await expect(page.getByLabel('Year', { exact: true })).toHaveText('2026');
  await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.goto('/calendar?lang=en&year=2026&month=12&day=2028-02-29');
  await expect(page.getByLabel('Month', { exact: true })).toHaveText('February');
  await expect(page.getByLabel('Year', { exact: true })).toHaveText('2028');
  await page.goto('/calendar?lang=en&year=1900&month=1');
  await expect(page.getByRole('button', { name: 'Previous month', exact: true })).toBeDisabled();
  await page.goto('/calendar?lang=en&year=2200&month=12');
  await expect(page.getByRole('button', { name: 'Next month', exact: true })).toBeDisabled();
});

for (const timezoneId of ['Pacific/Kiritimati', 'America/Los_Angeles']) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId, viewport: { width: 360, height: 800 } });
    test('narrow date picker and source boundaries do not drift with timezone', async ({
      page,
    }) => {
      await page.clock.install({ time: new Date('2026-07-01T01:00:00Z') });
      await page.goto('/calendar?lang=en&year=2026&month=7');
      await expect(page.getByRole('table')).toBeHidden();
      const picker = page.getByLabel('Choose a date', { exact: true });
      await picker.fill('2026-07-31');
      await expect(picker).toHaveValue('2026-07-31');
      await expect(
        page.getByRole('article', { name: 'LPDP — second-round applications', exact: true }),
      ).toContainText('30 Jun 2026 – 31 Jul 2026');
      await page.getByRole('button', { name: 'Show full month', exact: true }).click();
      await page.getByRole('button', { name: 'This month', exact: true }).click();
      await expect(page.getByLabel('Month', { exact: true })).toHaveText(
        new Date(
          2026,
          Number(timezoneId === 'Pacific/Kiritimati' ? '7' : '6') - 1,
          1,
        ).toLocaleString('en-GB', { month: 'long' }),
      );
      await expect(page.getByRole('button', { name: /Next date:/ })).toBeVisible();
      await page.getByRole('button', { name: /Next date:/ }).click();
      await expect(picker).toHaveValue(
        timezoneId === 'Pacific/Kiritimati' ? '2026-07-01' : '2026-06-30',
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  });
}
