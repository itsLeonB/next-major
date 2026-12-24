import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
import programs from '../assets/programs.json' with { type: 'json' };
const source = programs.find(program => program.id === 'mext')!;
for (const language of ['id', 'en'] as const) {
  test('reads the existing bilingual Opportunity from local D1: ' + language, async ({ page }) => {
    await page.goto('/explore?lang=' + language);
    await catalogReady(page);
    await expect(page.getByRole('heading', { name: source.name, exact: true })).toBeVisible();
    const text = language === 'en' ? source.en : source;
    await expect(page.getByText(text.cardSummary, { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: source.logoLabel, exact: true })).toBeVisible();
    await page.getByRole('article', { name: source.name, exact: true }).getByRole('button', { name: language === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(text.summary, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('link', { name: language === 'en' ? 'Official website' : 'Situs resmi' })).toHaveAttribute('href', source.url);
  });
}
