import { expect } from '@playwright/test';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { catalogReady, test } from './fixtures/public/fixtures';
import { sql, publish } from './fixtures/public/control';
import { retryAfterRestore, withHeldHydration } from './fixtures/public-recovery';

const seed = () => publish('restore');

test('initial SSR and client navigation read the real D1 record', async ({ page, request }) => {
  await sql("UPDATE catalog_opportunities SET source = json_set(source, '$.en.cardSummary', 'Local D1 navigation evidence') WHERE id = 'mext'");
  try {
    const response = await request.get('/explore?lang=en');
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('Local D1 navigation evidence');
    await page.goto('/?lang=en');
    const rpc = page.waitForResponse(response => response.url().includes('/_serverFn/'));
    await page.getByRole('link', { name: 'Explore first', exact: true }).click();
    expect((await rpc).ok()).toBe(true);
    await expect(page.getByText('Local D1 navigation evidence', { exact: true })).toBeVisible();
  } finally { await seed(); }
});

test('navigation shows loading while the server function is pending', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.goto('/?lang=en');
  await page.route('**/_serverFn/**', async route => { await gate; await route.continue(); });
  try {
    await page.getByRole('link', { name: 'Explore first', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveAttribute('aria-busy', 'true');
    release();
    await expect(page.getByRole('article').first()).toBeVisible();
  } finally { release(); }
});

test('missing D1 data shows a localized error and retry recovers', async ({ page, managedPublication: publish }) => {
  await page.goto('/support?lang=id');
  await sql('DELETE FROM catalog_opportunities');
  try {
    await page.getByRole('link', { name: "Explore", exact: true }).click();
    await expect(page.getByRole('alert')).toContainText("Could not load opportunities.");
    await retryAfterRestore(page, "Try again", () => publish('restore'));
    await expect(page.getByRole('article').first()).toBeVisible();
  } finally { await publish('restore'); }
});

test('Home keeps the public journey during a D1 Catalog failure and retry restores destinations', async ({ page, managedPublication: publish }) => {
  await page.goto('/support?lang=id');
  await sql('DELETE FROM catalog_opportunities');
  try {
    await page.getByRole('link', { name: "My journey", exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Could not load more destinations.');
    await expect(page.getByRole('heading', { name: 'Dream big. Start with one small step.', exact: true })).toBeVisible();
    await retryAfterRestore(page, 'Retry destinations', () => publish('restore'));
    await expect(page.getByRole('link', { name: /Japan.*opportunities to explore/ })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  } finally { await publish('restore'); }
});

test('SSR missing Catalog recovers during hydration without a retry click', async ({ page, managedPublication: publish }) => {
  await sql('DELETE FROM catalog_opportunities');
  try {
    await withHeldHydration(page, async release => {
      await page.goto('/explore?lang=id', { waitUntil: 'commit' });
      await expect(page.getByRole('alert')).toContainText("Could not load opportunities.");
      await publish('restore');
      release();
      await expect(page.getByRole('article').first()).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  } finally { await publish('restore'); }
});

test('SSR Home renders the public journey before Catalog loads and hydration reads restored destinations', async ({ page, managedPublication: publish }) => {
  await sql('DELETE FROM catalog_opportunities');
  try {
    await withHeldHydration(page, async release => {
      await page.goto('/?lang=id', { waitUntil: 'commit' });
      await expect(page.getByRole('heading', { name: 'Dream big. Start with one small step.', exact: true })).toBeVisible();
      await expect(page.getByRole('status').filter({ hasText: 'Loading more destinations…' })).toBeVisible();
      await publish('restore');
      release();
      await expect(page.getByRole('link', { name: /Japan.*opportunities to explore/ })).toBeVisible();
      await expect(page.getByRole('status').filter({ hasText: 'Loading more destinations…' })).toHaveCount(0);
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  } finally { await publish('restore'); }
});

test('server function rejects obsolete language options at its public input boundary', async ({ page, request }) => {
  await page.goto('/?lang=en');
  const rpc = page.waitForRequest(request => request.url().includes('/_serverFn/'));
  await page.getByRole('link', { name: 'Explore first', exact: true }).click();
  const url = new URL((await rpc).url());
  const payload = url.searchParams.get('payload');
  expect(payload).toBeTruthy();
  const obsolete = decodeServerFnRequest(payload!);
  obsolete.data.language = 'id';
  url.searchParams.set('payload', await encodeServerFnRequest(obsolete));
  const response = await request.get(url.toString(), { headers: { 'x-tsr-serverfn': 'true' } });
  expect(response.ok()).toBe(false);
  expect(await response.text()).not.toContain('MEXT · Government of Japan');
});

test('detail and comparison fetch current D1 data after the list has loaded', async ({ page }) => {
  await page.goto('/explore?lang=en');
  await catalogReady(page);
  const card = page.getByRole('article', { name: 'MEXT Scholarship', exact: true });
  await card.getByRole('checkbox').check();
  await page.getByRole('article', { name: 'Australia Awards', exact: true }).getByRole('checkbox').check();
  await sql("UPDATE catalog_opportunities SET source = json_set(source, '$.en.funding', 'Current D1 comparison evidence', '$.en.note', 'Current D1 detail evidence') WHERE id = 'mext'");
  try {
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('cell', { name: 'Current D1 comparison evidence', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await card.getByRole('button', { name: 'View details', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('Current D1 detail evidence', { exact: true })).toBeVisible();
  } finally { await seed(); }
});

test('a missing detail reports an error without losing the Catalog and retry recovers', async ({ page }) => {
  await page.goto('/explore?lang=id');
  await catalogReady(page);
  await sql("DELETE FROM catalog_opportunities WHERE id = 'mext'");
  try {
    await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: "View details", exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText("Could not load opportunities.");
    await seed(); await page.getByRole('dialog').getByRole('button', { name: "Try again", exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('article', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('article').first()).toHaveAccessibleName('MEXT Scholarship');
  } finally { await seed(); }
});

test('detail and comparison server functions reject invalid IDs and selection limits', async ({ page, request }) => {
  await page.goto('/explore?lang=en');
  await catalogReady(page);
  const detailRequest = page.waitForRequest(r => r.url().includes('/_serverFn/'));
  await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: 'View details', exact: true }).click();
  const detailURL = new URL((await detailRequest).url());
  const payload = detailURL.searchParams.get('payload')!;
  expect(payload).toContain('mext');
  detailURL.searchParams.set('payload', payload.replace('"mext"', '"../mext"'));
  const invalid = await request.get(detailURL.toString(), { headers: { 'x-tsr-serverfn': 'true' } });
  expect(invalid.ok()).toBe(false); expect(await invalid.text()).not.toContain('Government of Japan');
  await page.keyboard.press('Escape');
  await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('checkbox').check();
  await page.getByRole('article', { name: 'Australia Awards', exact: true }).getByRole('checkbox').check();
  const comparisonRequest = page.waitForRequest(r => r.url().includes('/_serverFn/'));
  await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
  const comparisonURL = new URL((await comparisonRequest).url());
  const comparePayload = comparisonURL.searchParams.get('payload')!;
  for (const ids of [['mext'], ['mext', 'mext'], ['mext', 'missing-opportunity'], ['mext', 'australia-awards', 'chevening', 'gks']]) {
    const serialized: unknown = JSON.parse(comparePayload);
    const replaceSelection = (value: unknown): boolean => {
      if (!value || typeof value !== 'object') return false;
      const object = value as Record<string, unknown>;
      if (Array.isArray(object.a) && JSON.stringify(object.a).includes('australia-awards')) {
        object.a = ids.map(s => ({ t: 1, s })); return true;
      }
      return Object.values(object).some(replaceSelection);
    };
    expect(replaceSelection(serialized)).toBe(true);
    comparisonURL.searchParams.set('payload', JSON.stringify(serialized));
    const response = await request.get(comparisonURL.toString(), { headers: { 'x-tsr-serverfn': 'true' } });
    expect(response.ok()).toBe(false); expect(await response.text()).not.toContain('Government of Japan');
  }
});

test('browser hydration and navigation have no runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/explore?lang=en');
  await expect(page.getByRole('article').first()).toBeVisible();
  await catalogReady(page);
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await page.getByRole('link', { name: 'Explore first', exact: true }).click();
  await expect(page.getByRole('article').first()).toBeVisible();
  expect(errors).toEqual([]);
});
