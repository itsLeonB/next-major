import { catalogReady, expect, test } from './fixtures/public/fixtures';

for (const width of [1440, 390])
  test(
    'University profile keeps institutional facts separate from listed admission processes at ' +
      width,
    async ({ page, request }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/explore?q=University%20of%20Oxford');
      await catalogReady(page);
      const card = page.getByRole('article', { name: 'University of Oxford', exact: true });
      await expect(card).toHaveCount(1);
      await expect(card).toContainText('Oxford, United Kingdom');
      await card.getByRole('button', { name: 'View details', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('link', { name: 'Oxford graduate admissions', exact: true }),
      ).toBeVisible();
      await expect(dialog).not.toContainText('No admissions are listed yet.');
      await expect(dialog).not.toContainText('Application dates');
      await expect(dialog).not.toContainText('Fees & study support');
      await expect(
        dialog.getByRole('link', { name: 'Official website', exact: true }),
      ).toHaveAttribute('href', 'https://www.ox.ac.uk/admissions');
      await expect(dialog).toContainText('QS World University Rankings');
      await expect(dialog).toContainText('Times Higher Education World University Rankings');
      await expect(
        dialog.getByRole('img', { name: 'University of Oxford', exact: true }),
      ).toHaveCount(2);
      await expect(dialog).toContainText('Unconfirmed');
      const index = await (await request.get('/assets/catalog/v1/discovery.json')).json();
      const entry = index.entries.find((value: { id: string }) => value.id === 'oxford-university');
      const detail = await (await request.get(entry.detailPath)).json();
      expect(detail.provider.id).toBe('oxford-university');
      expect(detail.opportunity).toBeUndefined();
      expect(detail.version).toBe(index.version);
      expect(detail.card.requirements).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(card.getByRole('button', { name: 'View details', exact: true })).toBeFocused();
      await card.getByRole('checkbox').check();
      await page
        .getByRole('searchbox', { name: 'Search opportunities', exact: true })
        .fill('Chevening');
      await page
        .getByRole('article', { name: 'Chevening Scholarship', exact: true })
        .getByRole('checkbox')
        .check();
      await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
      const table = page.getByRole('dialog').getByRole('table');
      await expect(table).toContainText('University · institution profile');
      await expect(table).toContainText('See listed admission processes.');
    },
  );

test('a standalone University lists no admission process', async ({ page }) => {
  await page.goto('/explore?q=Sample%20University');
  await catalogReady(page);
  const card = page.getByRole('article', { name: 'Sample University', exact: true });
  await expect(card.getByText('Conflicting sources — check before acting.')).toBeVisible();
  await expect(card).not.toContainText('Application dates');
  await card.getByRole('button', { name: 'View details' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(
    'No admissions are listed yet. This does not mean admissions are closed.',
  );
  await expect(dialog).not.toContainText('Application dates');
  await expect(dialog).not.toContainText('Application Round');
  await expect(dialog.getByRole('link', { name: 'Official website', exact: true })).toHaveAttribute(
    'href',
    'https://university.example/',
  );
});

test('two scholarships show their shared Provider and distinguish primary from additional Providers', async ({
  page,
  request,
}) => {
  await page.goto('/explore?q=Foreign%2C%20Commonwealth');
  await catalogReady(page);
  const index = await (await request.get('/assets/catalog/v1/discovery.json')).json();
  for (const name of ['Chevening Scholarship', 'Commonwealth Master’s Scholarships']) {
    const card = page.getByRole('article', { name, exact: true });
    if (name === 'Chevening Scholarship') {
      await expect(card).toContainText('Foreign, Commonwealth & Development Office');
      await card.getByRole('button', { name: 'View details', exact: true }).click();
    } else {
      await expect(card).toHaveCount(0);
      await page.goto('/explore?detail=commonwealth-masters');
    }
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name, exact: true })).toBeVisible();
    const shared = dialog
      .getByRole('listitem')
      .filter({
        has: page.getByRole('heading', {
          name: 'Foreign, Commonwealth & Development Office',
          exact: true,
        }),
      });
    await expect(
      shared.getByRole('link', { name: 'Provider website', exact: true }),
    ).toHaveAttribute(
      'href',
      'https://www.gov.uk/government/organisations/foreign-commonwealth-development-office',
    );
    await expect(shared).toContainText(
      name === 'Chevening Scholarship' ? 'Primary Provider' : 'Additional Provider',
    );
    if (name !== 'Chevening Scholarship') {
      const primary = dialog
        .getByRole('listitem')
        .filter({
          has: page.getByRole('heading', {
            name: 'Commonwealth Scholarship Commission in the UK',
            exact: true,
          }),
        });
      await expect(primary).toContainText('Primary Provider');
      await expect(primary).toContainText('United Kingdom');
      await expect(primary).toContainText('Provides UK government scholarships');
    }
    const entry = index.entries.find(
      (value: { card: { name: string } }) => value.card.name === name,
    );
    const detail = await (await request.get(entry.detailPath)).json();
    expect(detail.providers.map((value: { id: string }) => value.id)).toContain('fcdo');
    await page.keyboard.press('Escape');
  }
});
