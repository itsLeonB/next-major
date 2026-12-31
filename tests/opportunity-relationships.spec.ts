import { catalogReady, expect, test } from './fixtures/public/fixtures';

for (const width of [1440, 390])
  test(
    'linked automatic funding and graduate admission remain distinct at ' + width,
    async ({ page, request }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/explore?q=Clarendon&likely=true');
      await catalogReady(page);
      const card = page.getByRole('article', { name: 'Clarendon Scholarships', exact: true });
      await expect(card).toContainText('Likely Match · 2025 terms');
      await expect(card.getByText('Unconfirmed — check the sources before acting.')).toBeVisible();
      await expect(card).toContainText('Automatic consideration');
      await expect(card).toContainText('Study destinations: United Kingdom');
      await expect(card).toContainText('Provider country: United Kingdom');
      await expect(card).toContainText('Nationality rules: No nationality restrictions');
      await card.getByRole('button', { name: 'View details', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('Automatic consideration');
      await expect(dialog).toContainText(
        'No upcoming Application Round is listed. This does not mean applications are closed.',
      );
      await expect(
        dialog.getByRole('link', { name: 'University of Oxford', exact: true }),
      ).toHaveAttribute('href', /detail=oxford-university/);
      await dialog.getByRole('link', { name: 'Oxford graduate admissions', exact: true }).click();
      await expect(
        dialog.getByRole('heading', { name: 'Oxford graduate admissions', exact: true }),
      ).toBeVisible();
      await expect(dialog).toContainText('Admission Opportunity');
      await expect(dialog).toContainText('standard graduate application process');
      await expect(dialog).not.toContainText('Funding coverage');
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(
        page.getByRole('searchbox', { name: 'Search opportunities', exact: true }),
      ).toBeFocused();
      const index = await (await request.get('/assets/catalog/v2/discovery.json')).json();
      const entries = index.entries.filter((entry: { id: string }) =>
        ['oxford-graduate', 'clarendon'].includes(entry.id),
      );
      expect(entries).toHaveLength(2);
      for (const entry of entries) {
        const detail = await (await request.get(entry.detailPath)).json();
        expect(detail.version).toBe(index.version);
        expect(detail.opportunity.primaryProvider).toBe('oxford-university');
      }
    },
  );

test('independent scholarships keep separate application steps and do not imply complete coverage', async ({
  page,
}) => {
  await page.goto('/explore?q=Foreign%2C%20Commonwealth');
  await catalogReady(page);
  const chevening = page.getByRole('article', { name: 'Chevening Scholarship', exact: true });
  const commonwealth = page.getByRole('article', {
    name: 'Commonwealth Master’s Scholarships',
    exact: true,
  });
  await expect(chevening).toContainText('Separate application');
  await expect(commonwealth).toHaveCount(0);
  await chevening.getByRole('button', { name: 'View details', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Study destinations: United Kingdom');
  await expect(dialog).toContainText(
    'Destination list may be incomplete; other destinations are not ruled out.',
  );
  await expect(dialog).toContainText('Nationality rules: Unknown — check the official source');
  await expect(dialog).toContainText(
    'Eligible Universities are not listed. This does not rule out other Universities.',
  );
  await expect(dialog).toContainText('Separate application');
  await expect(dialog.getByRole('link', { name: 'Official website', exact: true })).toHaveAttribute(
    'href',
    'https://www.chevening.org/scholarship/indonesia/',
  );
  await page.goto('/explore?q=Commonwealth&likely=true&detail=commonwealth-masters');
  await expect(
    dialog.getByRole('heading', { name: 'Commonwealth Master’s Scholarships', exact: true }),
  ).toBeVisible();
  await expect(dialog).toContainText('Application method: Nomination');
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(commonwealth).toHaveCount(0);
});

test('University profiles link to their admission processes in the same release', async ({
  page,
}) => {
  await page.goto('/explore?q=University%20of%20Oxford');
  await catalogReady(page);
  const card = page.getByRole('article', { name: 'University of Oxford', exact: true });
  await card.getByRole('button', { name: 'View details', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toContainText('No admissions are listed yet.');
  await dialog.getByRole('link', { name: 'Oxford graduate admissions', exact: true }).click();
  await expect(
    dialog.getByRole('heading', { name: 'Oxford graduate admissions', exact: true }),
  ).toBeVisible();
});
