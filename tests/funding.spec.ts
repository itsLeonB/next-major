import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

const conditionalCitations = [
  { date: '2026-10-05', url: 'https://study.example/conditional-residence' },
  { date: '2026-10-06', url: 'https://study.example/conditional-funding' },
];

for (const width of [1440, 390]) {
  test(`conditional residence and Provider-label funding stay visible before Save: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const search =
      '/explore?q=Conditional&fullFunding=true&subject=Technology&teachingLanguage=English&noDeparture=true';
    await page.goto(search);
    await expect(page.getByRole('status')).toHaveText('0 opportunities');
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Include Likely Matches', exact: true }).check();
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    const label = page.getByRole('article', { name: 'Conditional Label Award', exact: true });
    const budget = page.getByRole('article', { name: 'Conditional Budget Award', exact: true });
    for (const card of [label, budget]) {
      await expect(card).toContainText('Likely Match');
      await expect(
        card.getByText('You have not lived in Germany for more than 15 months.', { exact: false }),
      ).toBeVisible();
      await expect(card).toContainText('Your residence history is not checked.');
    }
    for (const { date, url } of conditionalCitations) {
      await expect(
        label.getByRole('link', { name: new RegExp('checked ' + date) }),
      ).toHaveAttribute('href', url);
    }
    await expect(
      label.getByText(/Funding coverage is assumed.*costs remain unchecked/),
    ).toBeVisible();
    await expect(label).toContainText('A full scholarship for eligible master’s study.');
    await expect(budget).not.toContainText('costs remain unchecked');
    const budgetSources = budget.getByRole('link', { name: /checked 2026-10-04/ });
    expect(await budgetSources.count()).toBeGreaterThan(0);
    for (const source of await budgetSources.all()) {
      await expect(source).toHaveAttribute('href', 'https://study.example/conditional-terms');
    }
    await label.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('You have not lived in Germany for more than 15 months.');
    await expect(detail).toContainText('Funding coverage is assumed; costs remain unchecked.');
    await expect(detail).toContainText('Technology master’s study in Germany');
    await expect(detail).toContainText(
      'Tuition, housing, ordinary living costs and full course duration.',
    );
    for (const { date, url } of conditionalCitations) {
      await expect(
        detail.getByRole('link', { name: new RegExp('checked ' + date) }),
      ).toHaveAttribute('href', url);
    }
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await label.getByRole('checkbox').check();
    await page.getByRole('searchbox').fill('Conditional Budget');
    await expect(label).toHaveCount(0);
    await budget.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const comparison = page.getByRole('dialog');
    const conditions = comparison
      .getByRole('row')
      .filter({ has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }) });
    await expect(conditions).toContainText(
      'You have not lived in Germany for more than 15 months.',
    );
    await expect(conditions).toContainText('Funding coverage is assumed; costs remain unchecked.');
    const labelConditions = conditions
      .getByRole('cell')
      .filter({ hasText: 'Funding coverage is assumed; costs remain unchecked.' });
    for (const { date, url } of conditionalCitations) {
      await expect(
        labelConditions.getByRole('link', { name: new RegExp('checked ' + date) }),
      ).toHaveAttribute('href', url);
    }
    await expect(
      comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('Full Funding requires one sufficient stipend, with estimates only on request', async ({
  page,
}) => {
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
  await expect(match.getByRole('link', { name: /2025-05-02/ })).toHaveAttribute(
    'href',
    'https://budget.example/london',
  );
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

test('comparison retains numeric funding assumptions and budget limits', async ({ page }) => {
  await page.goto('/explore?q=Award&fullFunding=true&likely=true');
  await page
    .getByRole('article', { name: 'Budget Award', exact: true })
    .getByRole('checkbox')
    .check();
  await page
    .getByRole('article', { name: 'Estimated Award', exact: true })
    .getByRole('checkbox')
    .check();
  await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
  const conditions = page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }) });
  await expect(conditions).toContainText('Shared housing is available.');
  await expect(conditions).toContainText('Stipend: 16,000');
  await expect(conditions).toContainText('Travel and dependants excluded.');
});

test('Full Funding for MSc Data Systems cannot satisfy the MSc Software Engineering search', async ({
  page,
}) => {
  await page.goto(
    '/explore?type=scholarship&q=Budget&degreeProgramId=software-msc&fullFunding=true&likely=true',
  );
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Remove filter Full Funding' }).click();
  const award = page.getByRole('article', { name: 'Budget Award' });
  await expect(award).toContainText('MSc Software Engineering');
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('region', { name: 'Confirmed Match' })).toContainText(
    'Full Funding: documented shortfall',
  );
  await page.goto('/explore?type=scholarship&q=Budget&degreeProgramId=data-msc&fullFunding=true');
  await expect(award).toContainText('MSc Data Systems');
});

test('one Study Option must meet academic, Indonesian eligibility, funding and departure conditions', async ({
  page,
}) => {
  const destinations = [
    'japan',
    'korea',
    'china',
    'taiwan',
    'hongkong',
    'uk',
    'region-europe',
    'malaysia',
    'australia',
  ];
  const search =
    '/explore?type=scholarship&q=Budget&degree=S2&subject=Technology&teachingLanguage=English' +
    '&noPriorTies=true&fullFunding=true&noDeparture=true&country=singapore&moreCountries=' +
    encodeURIComponent(JSON.stringify(destinations));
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

test('without a funding filter, details distinguish a waiver shortfall from missing rent', async ({
  page,
}) => {
  await page.goto('/explore?q=Waiver');
  await page
    .getByRole('article', { name: 'Waiver Award' })
    .getByRole('button', { name: 'View details' })
    .click();
  const assessment = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(assessment).toContainText('Full Funding: documented shortfall');
  await expect(assessment).toContainText('Stipend: 0 · Tuition waiver: 9,000');
  await page.goto('/explore?q=Uncosted');
  await page
    .getByRole('article', { name: 'Uncosted Award' })
    .getByRole('button', { name: 'View details' })
    .click();
  await expect(assessment).toContainText('Full Funding: unknown');
  await expect(assessment).toContainText('Still to check: Rent is not published.');
  await page.goto('/explore?q=Waiver&detail=budget-award');
  const budgets = page.getByRole('region', { name: 'Funding Assessment' });
  await expect(budgets.filter({ hasText: 'MSc Data Systems' })).toContainText(
    'Full Funding: confirmed',
  );
  await expect(budgets.filter({ hasText: 'MSc Software Engineering' })).toContainText(
    'Tuition: 9,000',
  );
});
