import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
import { mext as source } from './fixtures/public/catalog';
for (const language of ['en'] as const) {
  test('reads the English Opportunity from the fixture build: ' + language, async ({ page }) => {
    await page.goto('/explore?q=MEXT&lang=' + language);
    await catalogReady(page);
    await expect(page.getByRole('heading', { name: source.name, exact: true })).toBeVisible();
    await expect(page.getByText(source.summary, { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: source.name, exact: true })).toBeVisible();
    await page
      .getByRole('article', { name: source.name, exact: true })
      .getByRole('button', { name: 'View details', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(source.summary, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Official website' })).toHaveAttribute(
      'href',
      source.url,
    );
  });
}
