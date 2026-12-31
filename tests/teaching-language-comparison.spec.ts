import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

test('comparison discloses country languages and sources for university and admission listings', async ({
  page,
}) => {
  await page.goto('/explore?q=Oxford&country=uk&teachingLanguage=English');
  await catalogReady(page);
  for (const name of ['University of Oxford', 'Oxford graduate admissions']) {
    await page.getByRole('article', { name, exact: true }).getByRole('checkbox').check();
  }
  const tray = page.getByRole('complementary', { name: 'Comparison selection' });
  await tray.getByRole('button', { name: 'Compare (2)', exact: true }).click();
  const row = page.getByRole('dialog').getByRole('row', { name: /Match and assumptions/ });
  const cells = row.getByRole('cell');
  for (const cell of [cells.nth(0), cells.nth(1)]) {
    await expect(cell).toContainText('Teaching languages: English');
    await expect(cell).toContainText('Country default');
    await expect(
      cell.getByRole('link', { name: /United Kingdom language source 1/ }),
    ).toBeVisible();
  }
});

for (const [degree, confidence, gap] of [
  ['S2', 'unknown', 'Language not published.'],
  ['S3', 'conflicting', 'The course sources disagree about teaching language.'],
] as const) {
  test(`comparison retains original ${confidence} language evidence with its country default`, async ({
    page,
  }) => {
    await page.goto('/explore?q=Scope&teachingLanguage=English&degree=' + degree);
    await catalogReady(page);
    await page
      .getByRole('article', { name: 'Scope Award', exact: true })
      .getByRole('checkbox')
      .check();
    await page.getByRole('searchbox').fill('Oxford');
    await page
      .getByRole('article', { name: 'Oxford graduate admissions', exact: true })
      .getByRole('checkbox')
      .check();
    const tray = page.getByRole('complementary', { name: 'Comparison selection' });
    await tray.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const cell = page
      .getByRole('dialog')
      .getByRole('row', { name: /Match and assumptions/ })
      .getByRole('cell')
      .nth(0);
    await expect(cell).toContainText('Country default');
    await expect(cell).toContainText('Original language finding: ' + confidence);
    await expect(cell).toContainText(gap);
    if (confidence === 'conflicting') {
      const sources = cell.getByRole('link', { name: /college\.example.*2025-04-04/ });
      await expect(sources).toHaveCount(2);
      await expect(sources.nth(0)).toHaveAttribute('href', 'https://college.example/language-a');
      await expect(sources.nth(1)).toHaveAttribute('href', 'https://college.example/language-b');
    }
  });
}
