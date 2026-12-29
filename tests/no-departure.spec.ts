import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

const label = 'No scholarship requirement to leave';

test('explicit permission matches on its own and explains the limits of scholarship terms', async ({
  page,
}) => {
  await page.goto('/explore?type=scholarship&q=Mobility');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('checkbox', { name: label }).check();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  const award = page.getByRole('article', { name: 'Mobility Award' });
  await expect(award).toContainText('Confirmed Match');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(match).toContainText('campus route');
  await expect(match).toContainText('The scholarship explicitly allows you to stay.');
  await expect(match).toContainText(
    'Check immigration rules, employment conditions and work rights separately.',
  );
  await expect(match.getByRole('link', { name: /2025-03-01/ })).toHaveAttribute(
    'href',
    'https://college.example/stay',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: `Remove filter ${label}` }).click();
  await expect(page.getByRole('button', { name: `Remove filter ${label}` })).toHaveCount(0);
  await expect(award).toContainText('Confirmed Match');
});

test('applying from Japan cannot use permission from the Indonesia-only interview route', async ({
  page,
}) => {
  await page.goto('/explore?q=Mobility&applyFrom=japan');
  await expect(page.getByRole('article', { name: 'Mobility Award' })).toContainText(
    'Confirmed Match',
  );
  await page.goto('/explore?q=Mobility&applyFrom=japan&noDeparture=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('checked silence only supports an opt-in assumption, not a binding return clause', async ({
  page,
}) => {
  await page.goto('/explore?q=Mobility&country=singapore&noDeparture=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Include Likely Matches' }).check();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await page
    .getByRole('article', { name: 'Mobility Award' })
    .getByRole('button', { name: 'View details' })
    .click();
  const match = page.getByRole('region', { name: 'Likely Match' });
  await expect(match).toContainText('regional route');
  await expect(match).toContainText('We checked the applicable scholarship terms');
  await expect(match).toContainText('a funded flight and encourage return but do not require it');
  await expect(match).toContainText(
    'Still to check: The provider does not explicitly rule out a return obligation.',
  );
  await expect(match.getByRole('link', { name: /2025-03-03/ })).toHaveAttribute(
    'href',
    'https://college.example/regional',
  );
});

test('deferred, disputed, unclear and missing terms cannot borrow permission from another Route', async ({
  page,
}) => {
  for (const query of [
    'q=Mobility&country=japan',
    'q=Mobility&country=australia',
    'q=Mobility&country=malaysia',
    'q=Scope',
    'q=Chevening',
  ]) {
    await page.goto(`/explore?${query}&noDeparture=true&likely=true`);
    await expect(page.getByRole('status')).toHaveText('0 opportunities');
  }
  await page.goto('/explore?q=Mobility&country=japan');
  await page
    .getByRole('article', { name: 'Mobility Award' })
    .getByRole('button', { name: 'View details' })
    .click();
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(match).toContainText('partner route');
  await expect(match).toContainText(
    'The scholarship requires you to leave, even though you can delay departure.',
  );
  await expect(match).not.toContainText('not eligible');
  await expect(match.getByRole('link', { name: /2025-03-02/ })).toHaveAttribute(
    'href',
    'https://college.example/return',
  );
});
