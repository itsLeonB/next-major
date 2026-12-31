import { expect } from '@playwright/test';
import { chooseDestination, test } from './fixtures/public/fixtures';

test('only one compatible Route and Round can confirm a match despite an unrelated gap', async ({
  page,
}) => {
  await page.goto('/explore?q=Scope&degree=S2&country=singapore');
  const award = page.getByRole('article', { name: 'Scope Award' });
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await chooseDestination(page, 'United Kingdom');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(award).toContainText('Confirmed Match');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Confirmed Match' });
  await expect(match).toContainText('autumn intake');
  await expect(match).toContainText('Campus application');
  await expect(match).not.toContainText('Partner nomination');
  await expect(match.getByRole('link', { name: /2025-02-10/ })).toHaveAttribute(
    'href',
    'https://college.example/levels',
  );
});

test('Likely Matches require opt-in and a supported assumption on an active condition', async ({
  page,
}) => {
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
  await expect(match.getByRole('link', { name: /2025-04-02/ })).toHaveAttribute(
    'href',
    'https://college.example/partners',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Remove filter Include Likely Matches' }).click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Scope&degree=S2&country=singapore&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Scope&degree=S3');
  await expect(award).toContainText('Confirmed Match');
});

test('country defaults supplement missing language without mixing option-specific evidence', async ({
  page,
}) => {
  const search = '/explore?q=Scope&country=region-asia&teachingLanguage=English';
  await page.goto(search + '&degree=S2&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Scope&degree=S3&teachingLanguage=English');
  await expect(page.getByRole('status')).toHaveText('1 opportunity');
  const defaultMatch = page.getByRole('article', { name: 'Scope Award' });
  await expect(defaultMatch).toContainText('Country default');
  await expect(defaultMatch).toContainText('United Kingdom');
  await expect(defaultMatch).not.toContainText('Confirmed Match');
  await page.goto('/explore?q=Scope&degree=S3&country=region-asia');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto(search + '&degree=S3&likely=true');
  const award = page.getByRole('article', { name: 'Scope Award' });
  await expect(award).toContainText('Likely Match');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Likely Match' });
  await expect(match).toContainText('Original language finding: assumed');
  await expect(match).toContainText('The doctoral handbook lists English.');
  await expect(match.getByRole('link', { name: /2025-04-03/ })).toHaveAttribute(
    'href',
    'https://college.example/handbook',
  );
});

test('only the latest past terms support a Likely Match, never an open Round or discontinued award', async ({
  page,
}) => {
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

for (const [scope, name, query] of [
  ['doctoral', 'Archive Award', 'degree=S3&country=singapore'],
  ['named course', 'Scope Award', 'degreeProgramId=data-msc&country=uk'],
  [
    'named Information Technology course',
    'Scope Award',
    'degreeProgramId=it-msc&subject=Technology&country=uk',
  ],
  [
    'specific Information Technology subject',
    'Scope Award',
    'degreeProgramId=it-msc&subject=Information%20Technology&country=uk',
  ],
  ['field and language', 'Scope Award', 'subject=Technology&teachingLanguage=English&country=uk'],
] as const) {
  test(
    'independent historical terms survive newer unrelated scopes: ' + scope,
    async ({ page }) => {
      await page.goto('/explore?q=' + encodeURIComponent(name) + '&likely=true&' + query);
      const award = page.getByRole('article', { name, exact: true });
      await expect(award).toContainText('Likely Match · 2021 terms');
      await award.getByRole('button', { name: 'View details' }).click();
      await expect(page.getByRole('region', { name: 'Likely Match' })).toContainText(
        'These remain the latest terms for this scope.',
      );
    },
  );
}

for (const [language, terms] of [
  ['', 'Campus application'],
  ['&teachingLanguage=Japanese', 'spring intake'],
] as const) {
  test('independent Round and Route terms survive newer failures: ' + terms, async ({ page }) => {
    await page.goto('/explore?q=Scope&country=uk&degree=S1&likely=true' + language);
    const award = page.getByRole('article', { name: 'Scope Award', exact: true });
    await expect(award).toContainText('Likely Match · 2021 terms');
    await award.getByRole('button', { name: 'View details' }).click();
    await expect(page.getByRole('region', { name: 'Likely Match' })).toContainText(terms);
  });
}

test('residence rules stay unknown even when the applicant applies from the required country', async ({
  page,
}) => {
  const search =
    '/explore?q=Scope&country=singapore&degree=S1&teachingLanguage=Japanese&applyFrom=indonesia&likely=true';
  await page.goto(search);
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto(search + '&detail=scope-award');
  const detail = page.getByRole('region', { name: 'Funding Assessment' });
  await expect(detail).toContainText('Residence rules: unknown');
  await expect(detail).toContainText('Permanent residence in Indonesia is required.');
  await expect(detail).not.toContainText('No legal residence required:');
});

test('newer scoped terms also block older unscoped terms when compatible', async ({ page }) => {
  await page.goto('/explore?q=Scope&country=singapore&degree=S1&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('newer failed terms block older generous terms only for the same scope', async ({ page }) => {
  await page.goto('/explore?q=Scope&degree=S2&country=uk&subject=Cybersecurity&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?q=Scope&degreeProgramId=software-msc&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

for (const [course, missing] of [
  ['it-msc', 'subject'],
  ['data-msc', 'optional descriptors'],
] as const) {
  for (const subject of ['', '&subject=Technology']) {
    test(`current course failure blocks historical terms with missing ${missing}${subject}`, async ({
      page,
    }) => {
      await page.goto('/explore?q=Overlap&likely=true&degreeProgramId=' + course + subject);
      await expect(page.getByRole('status')).toHaveText('0 opportunities');
    });
  }
}

test('explicit field, mode, language and location differences preserve independent terms for the same course', async ({
  page,
}) => {
  await page.goto(
    '/explore?q=Overlap&likely=true&degreeProgramId=overlap-msc&subject=Technology&studyMode=coursework&teachingLanguage=English&country=uk',
  );
  const award = page.getByRole('article', { name: 'Overlap Award', exact: true });
  await expect(award).toContainText('Likely Match · 2021 terms');
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('region', { name: 'Likely Match' })).toContainText(
    'These remain the latest terms for this course.',
  );
});

test('a past exception cannot replace current terms, and a missing finding cannot pass', async ({
  page,
}) => {
  await page.goto('/explore?q=Scope&degree=S3&country=uk&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});
