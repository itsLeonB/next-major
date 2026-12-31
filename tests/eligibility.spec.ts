import { expect } from '@playwright/test';
import { chooseCatalogOption } from './catalog-picker';
import { test, catalogReady } from './fixtures/public/fixtures';

test('Indonesian citizens can change interview country without proving residence or changing nationality', async ({
  page,
}) => {
  await page.goto('/explore?type=scholarship&q=Bridge+Award');
  await catalogReady(page);
  const award = page.getByRole('article', { name: 'Bridge Award' });
  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  const location = page.getByLabel('Apply from', { exact: true });
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(award).toContainText('Confirmed Match');
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(match).toContainText('Home interview');
  await expect(match).toContainText('Interview: in person in Indonesia');
  await page.keyboard.press('Escape');
  await filters.click();
  await expect(page.getByRole('button', { name: 'Remove Indonesia', exact: true })).toBeVisible();
  await location.fill('Kenya');
  await expect(page.getByRole('option', { name: 'Kenya', exact: true })).toBeVisible();
  await location.press('Escape');
  await chooseCatalogOption(page, 'Apply from', 'Japan');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(match).toContainText('Tokyo interview');
  await expect(match).toContainText('Interview: in person in Japan');
  await expect(match).toContainText('Eligible nationalities: Indonesia, Malaysia');
  await expect(match).toContainText('No legal residence required.');
  await expect(match.getByRole('link', { name: /2025-06-12/ }).first()).toHaveAttribute(
    'href',
    'https://college.example/rules',
  );
});

test('prior ties are independent of application location and exclude past degrees, not future study', async ({
  page,
}) => {
  await page.goto('/explore?type=scholarship&q=Bridge+Award&applyFrom=malaysia');
  await catalogReady(page);
  const award = page.getByRole('article', { name: 'Bridge Award' });
  await expect(award).toContainText('Confirmed Match');
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('region', { name: 'Confirmed Match' })).toContainText(
    'A degree from Malaysia is required.',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByLabel('Exclude required prior foreign ties', { exact: true }).check();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Remove filter Apply from Malaysia' }).click();
  await expect(award).toContainText('Confirmed Match');
  await expect(
    page.getByRole('button', { name: 'Remove filter Exclude required prior foreign ties' }),
  ).toBeVisible();
});

test('unknown attendance and incompatible steps cannot support even a Likely Match', async ({
  page,
}) => {
  await page.goto('/explore?type=scholarship&q=Bridge+Award&applyFrom=canada&likely=true');
  await catalogReady(page);
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});
