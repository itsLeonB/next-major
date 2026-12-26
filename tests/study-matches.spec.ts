import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

test('only one compatible Route and Round can confirm a match despite an unrelated gap', async ({ page }) => {
  await page.goto('/explore?q=Scope&degree=S2&country=singapore');
  const award = page.getByRole('article', { name: 'Scope Award' });
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByLabel('Destination', { exact: true }).selectOption('uk');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(award).toContainText('Confirmed Match');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(match).toContainText('autumn intake');
  await expect(match).toContainText('Campus application');
  await expect(match).not.toContainText('Partner nomination');
  await expect(match.getByRole('link', { name: /2025-02-10/ })).toHaveAttribute('href', 'https://college.example/levels');
});

test('Likely Matches require opt-in and a supported assumption on an active condition', async ({ page }) => {
  await page.goto('/explore?q=Scope&degree=S3&country=singapore');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Include Likely Matches' }).check();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  const award = page.getByRole('article', { name: 'Scope Award' });
  await expect(award).toContainText('Likely Match');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Likely Match' });
  await expect(match).toContainText('Assumption: The partner list includes the Singapore campus.');
  await expect(match).toContainText('Still to check: The award does not name the campus.');
  await expect(match.getByRole('link', { name: /2025-04-02/ })).toHaveAttribute('href', 'https://college.example/partners');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Remove filter Include Likely Matches' }).click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Scope&degree=S2&country=singapore&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Scope&degree=S3');
  await expect(award).toContainText('Confirmed Match');
});

test('only the latest past terms support a Likely Match, never an open Round or discontinued award', async ({ page }) => {
  await page.goto('/explore?q=Archive&degree=S2');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Archive&degree=S2&likely=true');
  const award = page.getByRole('article', { name: 'Archive Award' });
  await expect(award).toContainText('Likely Match · 2024 terms');
  await award.getByRole('button', { name: 'View details' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('2024 terms');
  await expect(dialog).toContainText('Current terms unavailable.');
  await expect(dialog).toContainText('No upcoming Application Round is listed');
  await expect(dialog).not.toContainText(/2021|applications open|deadline:/i);
  await page.goto('/explore?q=Retired&degree=S2&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('a past exception cannot replace current terms, and a missing finding cannot pass', async ({ page }) => {
  await page.goto('/explore?q=Scope&degree=S3&country=uk&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});
