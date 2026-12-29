import { catalogReady, expect, test } from './fixtures/public/fixtures';

for (const status of ['confirmed', 'unconfirmed', 'conflicting'] as const)
  test(`evidence shows ${status} facts without inheriting Provider confirmation`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: status === 'unconfirmed' ? 390 : 1440, height: 900 });
    await page.route('**/assets/catalog/v1/*/chevening.json', async (route) => {
      const response = await route.fetch();
      const detail = await response.json();
      const sourceUrls = [
        'https://www.chevening.org/scholarships/',
        'https://www.chevening.org/scholarship/indonesia/',
      ];
      detail.card.catalog.verification = {
        status,
        sourceUrls,
        officialSourceUrls: status === 'unconfirmed' ? [] : sourceUrls,
        lastCheckedAt: '2026-12-24',
        lastVerifiedAt: '2020-01-01',
        lastCheckOutcome: 'failed',
        ...(status === 'conflicting'
          ? {
              conflicts: [
                {
                  field: 'funding',
                  previousValue: 'Full funding',
                  claims: [
                    { sourceUrl: sourceUrls[0], value: 'Full funding' },
                    { sourceUrl: sourceUrls[1], value: 'Partial funding' },
                  ],
                },
              ],
            }
          : {}),
      };
      await route.fulfill({ response, json: detail });
    });
    await page.goto('/explore?q=Chevening');
    await catalogReady(page);
    await page
      .getByRole('article', { name: 'Chevening Scholarship', exact: true })
      .getByRole('button', { name: 'View details', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    if (status !== 'confirmed')
      await expect(
        dialog.getByText(
          status === 'conflicting'
            ? 'Conflicting facts — check both sources below before acting.'
            : 'Unconfirmed facts — check official sources before acting.',
          { exact: true },
        ),
      ).toBeVisible();
    await expect(dialog).toContainText('Last checked: 2026-12-24');
    await expect(dialog).toContainText('Last successful official verification: 2020-01-01');
    await expect(dialog).toContainText('Last check result: Failed');
    await expect(dialog).toContainText('Foreign, Commonwealth & Development Office: Confirmed');
    await expect(
      dialog.getByRole('link', {
        name: 'Opportunity source 1: www.chevening.org · 1',
        exact: true,
      }),
    ).toHaveAttribute('href', 'https://www.chevening.org/scholarships/');
    if (status === 'unconfirmed') {
      await expect(dialog).toContainText('Opportunity: Unconfirmed');
      await expect(dialog).toContainText(
        'Secondary evidence — check official sources before acting.',
      );
    } else if (status === 'conflicting') {
      await expect(dialog).toContainText('Opportunity: Conflicting sources');
      await expect(dialog).toContainText('funding — prior value retained: Full funding');
      await expect(
        dialog.getByRole('link', {
          name: 'Opportunity funding claim 1: Full funding · www.chevening.org',
          exact: true,
        }),
      ).toContainText('Full funding');
      await expect(
        dialog.getByRole('link', {
          name: 'Opportunity funding claim 2: Partial funding · www.chevening.org',
          exact: true,
        }),
      ).toContainText('Partial funding');
    } else {
      await expect(dialog).toContainText('Opportunity: Confirmed');
      await expect(dialog).not.toContainText('Secondary evidence');
    }
  });

test('discovery, details and comparison share the built release without Catalog tables', async ({
  page,
  request,
}) => {
  const paths: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/assets/catalog/')) paths.push(new URL(req.url()).pathname);
  });
  await page.goto('/explore?q=Chevening');
  await catalogReady(page);
  const card = page.getByRole('article', { name: 'Chevening Scholarship', exact: true });
  await expect(card).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('2 opportunities');
  await expect(
    page.getByRole('article', { name: 'University of Greenwich', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(card).toContainText('Foreign, Commonwealth & Development Office');
  expect(paths).toEqual([]);
  const indexResponse = await request.get('/assets/catalog/v1/discovery.json');
  expect(indexResponse.ok()).toBe(true);
  const index = await indexResponse.json();
  expect(index.entries.map((entry: { id: string }) => entry.id)).toContain('chevening');
  const detailPath = index.entries.find(
    (entry: { id: string }) => entry.id === 'chevening',
  ).detailPath;
  const detailResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === detailPath,
  );
  await card.getByRole('button', { name: 'View details', exact: true }).click();
  expect((await detailResponse).ok()).toBe(true);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('fully funded one-year');
  await expect(dialog.getByRole('link', { name: 'Provider website', exact: true })).toHaveAttribute(
    'href',
    'https://www.gov.uk/government/organisations/foreign-commonwealth-development-office',
  );
  await expect(
    dialog.getByRole('link', { name: 'Opportunity source 1: www.chevening.org · 1', exact: true }),
  ).toHaveAttribute('href', 'https://www.chevening.org/scholarships/');
  await expect(dialog).toContainText('Confirmed');
  const detail = await (await request.get(detailPath)).json();
  expect(detail.version).toBe(index.version);
  expect(detail.opportunity.id).toBe('chevening');
  expect(paths).toEqual([detailPath]);
  await page.keyboard.press('Escape');
  await card.getByRole('checkbox').check();
  await page.getByRole('searchbox', { name: 'Search opportunities', exact: true }).fill('MEXT');
  const mext = page.getByRole('article', {
    name: 'Japanese Government (MEXT) Scholarship',
    exact: true,
  });
  await expect(mext).toBeVisible();
  await mext.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('table')).toContainText('Chevening Scholarship');
  await expect(page.getByRole('dialog').getByRole('table')).toContainText(
    'Check current eligibility and application requirements on the official website.',
  );
});
