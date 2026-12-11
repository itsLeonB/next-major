import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const seed = () => execFileSync('bun', ['run', 'db:seed'], { stdio: 'pipe' });
const sql = (command: string) => execFileSync('bunx', ['wrangler', 'd1', 'execute', 'nextmajor-local', '--local', '--command', command], { stdio: 'pipe' });

test('initial SSR and client navigation read the real D1 record', async ({ page, request }) => {
  sql("UPDATE catalog_opportunities SET source = json_set(source, '$.en.cardSummary', 'Local D1 navigation evidence') WHERE id = 'mext'");
  try {
    const response = await request.get('/explore?lang=en');
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('Local D1 navigation evidence');
    await page.goto('/?lang=en');
    const rpc = page.waitForResponse(response => response.url().includes('/_serverFn/'));
    await page.getByRole('link', { name: 'Explore first', exact: true }).click();
    expect((await rpc).ok()).toBe(true);
    await expect(page.getByText('Local D1 navigation evidence', { exact: true })).toBeVisible();
  } finally { seed(); }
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

test('missing D1 data shows a localized error and retry recovers', async ({ page }) => {
  sql('DELETE FROM catalog_opportunities');
  try {
    await page.goto('/explore?lang=id');
    await expect(page.getByRole('alert')).toContainText('Peluang tidak dapat dimuat.');
    seed();
    await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
    await expect(page.getByRole('article').first()).toBeVisible();
  } finally { seed(); }
});

test('Home reports a localized D1 failure and retry recovers without inventing Planner data', async ({ page }) => {
  sql('DELETE FROM catalog_opportunities');
  try {
    await page.goto('/?lang=id');
    await expect(page.getByRole('alert')).toContainText('Perjalananmu tidak dapat dimuat.');
    seed();
    await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Mimpi besar. Mulai dari satu langkah.', exact: true })).toBeVisible();
  } finally { seed(); }
});

test('server function rejects an invalid language at its public input boundary', async ({ page, request }) => {
  await page.goto('/?lang=en');
  const rpc = page.waitForRequest(request => request.url().includes('/_serverFn/'));
  await page.getByRole('link', { name: 'Explore first', exact: true }).click();
  const url = new URL((await rpc).url());
  const payload = url.searchParams.get('payload');
  expect(payload).toBeTruthy();
  url.searchParams.set('payload', payload!.replace('"en"', '"invalid-language"'));
  const response = await request.get(url.toString(), { headers: { 'x-tsr-serverfn': 'true' } });
  expect(response.ok()).toBe(false);
  expect(await response.text()).not.toContain('MEXT · Government of Japan');
});

test('detail and comparison fetch current D1 data after the list has loaded', async ({ page }) => {
  await page.goto('/explore?lang=en');
  const card = page.getByRole('article', { name: 'MEXT Scholarship', exact: true });
  await card.getByRole('checkbox').check();
  await page.getByRole('article', { name: 'Australia Awards', exact: true }).getByRole('checkbox').check();
  sql("UPDATE catalog_opportunities SET source = json_set(source, '$.en.funding', 'Current D1 comparison evidence', '$.en.note', 'Current D1 detail evidence') WHERE id = 'mext'");
  try {
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('cell', { name: 'Current D1 comparison evidence', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await card.getByRole('button', { name: 'View details', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('Current D1 detail evidence', { exact: true })).toBeVisible();
  } finally { seed(); }
});

test('a missing detail reports an error without losing the Catalog and retry recovers', async ({ page }) => {
  await page.goto('/explore?lang=id');
  sql("DELETE FROM catalog_opportunities WHERE id = 'mext'");
  try {
    await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: 'Lihat detail', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Peluang tidak dapat dimuat.');
    seed(); await page.getByRole('dialog').getByRole('button', { name: 'Coba lagi', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('article', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('article').first()).toHaveAccessibleName('MEXT Scholarship');
  } finally { seed(); }
});

test('detail and comparison server functions reject invalid IDs and selection limits', async ({ page, request }) => {
  await page.goto('/explore?lang=en');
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
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await page.getByRole('link', { name: 'Explore first', exact: true }).click();
  await expect(page.getByRole('article').first()).toBeVisible();
  expect(errors).toEqual([]);
});
