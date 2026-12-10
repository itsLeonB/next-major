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
    await page.getByRole('link', { name: 'Explore opportunities', exact: true }).click();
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
    await page.getByRole('link', { name: 'Explore opportunities', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveAttribute('aria-busy', 'true');
    release();
    await expect(page.getByRole('article')).toBeVisible();
  } finally { release(); }
});

test('missing D1 data shows a localized error and retry recovers', async ({ page }) => {
  sql("DELETE FROM catalog_opportunities WHERE id = 'mext'");
  try {
    await page.goto('/explore?lang=id');
    await expect(page.getByRole('alert')).toContainText('Peluang tidak dapat dimuat.');
    seed();
    await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
    await expect(page.getByRole('article')).toBeVisible();
  } finally { seed(); }
});

test('server function rejects an invalid language at its public input boundary', async ({ page, request }) => {
  await page.goto('/?lang=en');
  const rpc = page.waitForRequest(request => request.url().includes('/_serverFn/'));
  await page.getByRole('link', { name: 'Explore opportunities', exact: true }).click();
  const url = new URL((await rpc).url());
  const payload = url.searchParams.get('payload');
  expect(payload).toBeTruthy();
  url.searchParams.set('payload', payload!.replace('"en"', '"invalid-language"'));
  const response = await request.get(url.toString(), { headers: { 'x-tsr-serverfn': 'true' } });
  expect(response.ok()).toBe(false);
  expect(await response.text()).not.toContain('MEXT · Government of Japan');
});

test('browser hydration and navigation have no runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/explore?lang=en');
  await expect(page.getByRole('article')).toBeVisible();
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await page.getByRole('link', { name: 'Explore opportunities', exact: true }).click();
  await expect(page.getByRole('article')).toBeVisible();
  expect(errors).toEqual([]);
});
