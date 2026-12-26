import { catalogReady, expect, sql, test } from './fixtures/public/fixtures';

for (const status of ['confirmed', 'unconfirmed', 'conflicting'] as const) test(`evidence shows ${status} facts without inheriting Provider confirmation`, async ({ page }) => {
  await page.setViewportSize({ width: status === 'unconfirmed' ? 390 : 1440, height: 900 });
  await page.route('**/assets/catalog/v1/*/chevening.json', async route => {
    const response = await route.fetch();
    const detail = await response.json();
    const sourceUrls = ['https://www.chevening.org/scholarships/', 'https://www.chevening.org/scholarship/indonesia/'];
    detail.card.catalog.verification = {
      status, sourceUrls, officialSourceUrls: status === 'unconfirmed' ? [] : sourceUrls,
      lastCheckedAt: '2026-12-24', lastVerifiedAt: '2020-01-01', lastCheckOutcome: 'failed',
      ...(status === 'conflicting' ? { conflicts: [{ field: 'funding', previousValue: 'Full funding', claims: [
        { sourceUrl: sourceUrls[0], value: 'Full funding' }, { sourceUrl: sourceUrls[1], value: 'Partial funding' },
      ] }] } : {}),
    };
    await route.fulfill({ response, json: detail });
  });
  await page.goto('/explore?q=Chevening');
  await catalogReady(page);
  await page.getByRole('article', { name: 'Chevening Scholarship', exact: true }).getByRole('button', { name: 'View details', exact: true }).click();
  const dialog = page.getByRole('dialog');
  if (status !== 'confirmed') await expect(dialog.getByText(status === 'conflicting'
    ? 'Conflicting facts — check both sources below before acting.'
    : 'Unconfirmed facts — check official sources before acting.', { exact: true })).toBeVisible();
  await expect(dialog).toContainText('Last checked: 2026-12-24');
  await expect(dialog).toContainText('Last successful official verification: 2020-01-01');
  await expect(dialog).toContainText('Last check result: Failed');
  await expect(dialog).toContainText('Foreign, Commonwealth & Development Office: Confirmed');
  await expect(dialog.getByRole('link', { name: 'Opportunity source 1: www.chevening.org · 1', exact: true })).toHaveAttribute('href', 'https://www.chevening.org/scholarships/');
  if (status === 'unconfirmed') {
    await expect(dialog).toContainText('Opportunity: Unconfirmed');
    await expect(dialog).toContainText('Secondary evidence — check official sources before acting.');
  } else if (status === 'conflicting') {
    await expect(dialog).toContainText('Opportunity: Conflicting sources');
    await expect(dialog).toContainText('funding — prior value retained: Full funding');
    await expect(dialog.getByRole('link', { name: 'Opportunity funding claim 1: Full funding · www.chevening.org', exact: true })).toContainText('Full funding');
    await expect(dialog.getByRole('link', { name: 'Opportunity funding claim 2: Partial funding · www.chevening.org', exact: true })).toContainText('Partial funding');
  } else {
    await expect(dialog).toContainText('Opportunity: Confirmed');
    await expect(dialog).not.toContainText('Secondary evidence');
  }
});

test('static discovery stays searchable while the legacy request stalls and fails', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/_serverFn/**', async route => {
    await gate;
    await route.abort('failed');
  });
  try {
    await page.goto('/explore?q=Chevening');
    await catalogReady(page);
    const search = page.getByRole('searchbox', { name: 'Search opportunities', exact: true });
    await expect(page.getByRole('region', { name: 'Loading opportunities' })).toBeVisible();
    const card = page.getByRole('article', { name: 'Chevening Scholarship', exact: true });
    await expect(card).toBeVisible();
    await search.fill('MEXT');
    await expect(card).toHaveCount(0);
    await search.fill('Chevening');
    await expect(card).toBeVisible();
    release();
    await expect(page.getByRole('alert')).toContainText('Could not load opportunities.');
    await expect(card).toBeVisible();
  } finally { release(); }
});

test('discovers one YAML Scholarship alongside legacy results and loads its evidence without Catalog tables', async ({ page, request, managedPublication }) => {
  void managedPublication;
  await page.goto('/explore?lang=en');
  await catalogReady(page);
  await expect(page.getByRole('article', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search opportunities', exact: true }).fill('Chevening');
  await expect(page.getByRole('status')).toHaveText('1 opportunity');
  await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  const card = page.getByRole('article', { name: 'Chevening Scholarship', exact: true });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Foreign, Commonwealth & Development Office');
  await sql("DELETE FROM catalog_opportunities WHERE id='chevening'");
  await page.reload();
  await catalogReady(page);
  await expect(card).toHaveCount(1);
  // The static publication must remain readable even when Catalog D1 reads fail.
  await sql('ALTER TABLE catalog_opportunities RENAME TO hidden_catalog_opportunities');
  try {
    await page.goto('/explore?q=Chevening');
    await catalogReady(page);
    await expect(page.getByRole('alert')).toContainText('Could not load opportunities.');
    await expect(card).toBeVisible();
  } finally {
    await sql('ALTER TABLE hidden_catalog_opportunities RENAME TO catalog_opportunities');
  }
  await sql('ALTER TABLE catalog_opportunities RENAME TO hidden_catalog_opportunities');
  await sql('ALTER TABLE catalog_documents RENAME TO hidden_catalog_documents');
  try {
    await page.goto('/explore?lang=en');
    await catalogReady(page);
    await expect(page.getByRole('alert')).toContainText('Results may be incomplete.');
    await expect(card).toHaveCount(1);
    await page.getByRole('searchbox', { name: 'Search opportunities', exact: true }).fill('Chevening');
    await expect(page).toHaveURL(/q=Chevening/);
    await expect(card).toHaveCount(1);
    const indexResponse = await request.get('/assets/catalog/v1/discovery.json');
    expect(indexResponse.ok()).toBe(true);
    const index = await indexResponse.json();
    expect(index.entries.map((entry: { id: string }) => entry.id)).toContain('chevening');
    const detailPath = index.entries.find((entry: { id: string }) => entry.id === 'chevening').detailPath;
    const detailResponse = page.waitForResponse(response => new URL(response.url()).pathname === detailPath);
    await card.getByRole('button', { name: 'View details', exact: true }).click();
    expect((await detailResponse).ok()).toBe(true);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('fully funded one-year');
    await expect(dialog.getByRole('link', { name: 'Provider website', exact: true })).toHaveAttribute('href', 'https://www.gov.uk/government/organisations/foreign-commonwealth-development-office');
    await expect(dialog.getByRole('link', { name: 'Opportunity source 1: www.chevening.org · 1', exact: true })).toHaveAttribute('href', 'https://www.chevening.org/scholarships/');
    await expect(dialog).toContainText('Confirmed');
    const detail = await (await request.get(detailPath)).json();
    expect(detail.version).toBe(index.version);
    expect(detail.opportunity.id).toBe('chevening');
  } finally {
    await sql('ALTER TABLE hidden_catalog_documents RENAME TO catalog_documents');
    await sql('ALTER TABLE hidden_catalog_opportunities RENAME TO catalog_opportunities');
  }
  await page.keyboard.press('Escape');
  await card.getByRole('checkbox').check();
  await page.getByRole('searchbox', { name: 'Search opportunities', exact: true }).fill('MEXT');
  const legacy = page.getByRole('article', { name: 'MEXT Scholarship', exact: true });
  await expect(legacy).toBeVisible();
  await legacy.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('table')).toContainText('Chevening Scholarship');
  await expect(page.getByRole('dialog').getByRole('table')).toContainText('Check current eligibility and application requirements on the official website.');
});
