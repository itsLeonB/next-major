import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

test('Full Funding requires one sufficient stipend, with estimates only on request', async ({ page }) => {
  await page.goto('/explore?q=Award');
  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  const apply = page.getByRole('button', { name: 'Apply filters' });
  await filters.click();
  await page.getByRole('checkbox', { name: 'Full Funding' }).check();
  await apply.click();
  const award = page.getByRole('article', { name: 'Budget Award' });
  const estimate = page.getByRole('article', { name: 'Estimated Award' });
  await expect(award).toContainText('Confirmed Match');
  await expect(estimate).toHaveCount(0);
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(match).toContainText('MSc Data Systems');
  await expect(match).not.toContainText('MSc Software Engineering');
  await expect(match).toContainText('Full Funding: confirmed');
  await expect(match).toContainText('London · September 2025 to August 2026 · GBP');
  await expect(match).toContainText('Stipend: 16,000');
  await expect(match).toContainText('Tuition: 0');
  await expect(match).toContainText('Housing: 9,000');
  await expect(match).toContainText('Living costs excluding housing: 6,000');
  await expect(match).toContainText('Taxes: 500');
  await expect(match).toContainText('Mandatory fees: 500');
  await expect(match).toContainText('Travel and dependants excluded.');
  await expect(match.getByRole('link', { name: /2025-05-02/ })).toHaveAttribute('href', 'https://budget.example/london');
  await page.keyboard.press('Escape');
  await filters.click();
  await page.getByRole('checkbox', { name: 'Include Likely Matches' }).check();
  await apply.click();
  await expect(estimate).toContainText('Likely Match');
  await expect(page.getByRole('article', { name: /Waiver Award|Uncosted Award/ })).toHaveCount(0);
  await estimate.getByRole('button', { name: 'View details' }).click();
  const likely = page.getByRole('region', { name: 'Likely Match' });
  await expect(likely).toContainText('Full Funding: supported estimate');
  await expect(likely).toContainText('Assumption: Shared housing is available.');
  await expect(likely).toContainText('Still to check: Room allocation is pending.');
});

test('Full Funding for MSc Data Systems cannot satisfy the MSc Software Engineering search', async ({ page }) => {
  await page.goto('/explore?type=scholarship&q=Budget&degreeProgramId=software-msc&fullFunding=true&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Remove filter Full Funding' }).click();
  const award = page.getByRole('article', { name: 'Budget Award' });
  await expect(award).toContainText('MSc Software Engineering');
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('region', { name: 'Confirmed Match' })).toContainText('Full Funding: documented shortfall');
  await page.goto('/explore?type=scholarship&q=Budget&degreeProgramId=data-msc&fullFunding=true');
  await expect(award).toContainText('MSc Data Systems');
});

test('one Study Option must meet academic, Indonesian eligibility, funding and departure conditions', async ({ page }) => {
  const destinations = ['japan', 'korea', 'china', 'taiwan', 'hongkong', 'uk', 'region-europe', 'malaysia', 'australia'];
  const search = '/explore?type=scholarship&q=Budget&degree=S2&subject=Technology&teachingLanguage=English'
    + '&noPriorTies=true&fullFunding=true&noDeparture=true&country=singapore&moreCountries=' + encodeURIComponent(JSON.stringify(destinations));
  await page.goto(search);
  const award = page.getByRole('article', { name: 'Budget Award' });
  await expect(award).toContainText('MSc Data Systems');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(match).toContainText('Indonesian citizenship: confirmed');
  await expect(match).toContainText('No required prior foreign ties: confirmed');
  await expect(match).toContainText('Full Funding: confirmed');
  await expect(match).toContainText('The scholarship explicitly allows you to stay.');
  await page.goto(search + '&degreeProgramId=software-msc&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Remove filter Full Funding' }).click();
  await expect(award).toContainText('MSc Software Engineering');
});

test('without a funding filter, details distinguish a waiver shortfall from missing rent', async ({ page }) => {
  await page.goto('/explore?q=Waiver');
  await page.getByRole('article', { name: 'Waiver Award' }).getByRole('button', { name: 'View details' }).click();
  const assessment = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(assessment).toContainText('Full Funding: documented shortfall');
  await expect(assessment).toContainText('Stipend: 0 · Tuition waiver: 9,000');
  await page.goto('/explore?q=Uncosted');
  await page.getByRole('article', { name: 'Uncosted Award' }).getByRole('button', { name: 'View details' }).click();
  await expect(assessment).toContainText('Full Funding: unknown');
  await expect(assessment).toContainText('Still to check: Rent is not published.');
  await page.goto('/explore?q=Waiver&detail=budget-award');
  const budgets = page.getByRole('region', { name: 'Funding Assessment' });
  await expect(budgets.filter({ hasText: 'MSc Data Systems' })).toContainText('Full Funding: confirmed');
  await expect(budgets.filter({ hasText: 'MSc Software Engineering' })).toContainText('Tuition: 9,000');
});
