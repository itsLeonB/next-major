import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
import { listings as programs } from './fixtures/public/catalog';
const source = programs.find(program => program.id === 'mext')!;
for (const language of ['en'] as const) {
  test('reads the English Opportunity from the approved build: ' + language, async ({ page }) => {
    await page.goto('/explore?q=MEXT&lang=' + language);
    await catalogReady(page);
    await expect(page.getByRole('heading', { name: source.name, exact: true })).toBeVisible();
    const text = source;
    await expect(page.getByText(text.cardSummary, { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: source.logoLabel, exact: true })).toBeVisible();
    await page.getByRole('article', { name: source.name, exact: true }).getByRole('button', { name: 'View details', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(text.summary, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Official website' })).toHaveAttribute('href', source.url);
  });
}
