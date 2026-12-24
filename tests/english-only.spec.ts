import { expect, test, catalogReady } from './fixtures/public/fixtures';
import programs from '../assets/programs.json' with { type: 'json' };

for (const width of [390, 1440]) test(`legacy language inputs cannot change the English Catalog and Calendar: ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(() => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ language: 'id', lang: 'id' })));
  await page.goto('/explore?lang=id');
  await catalogReady(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('navigation', { name: 'Main navigation', exact: true })).toBeVisible();
  const source = programs.find(program => program.id === 'mext')!;
  const card = page.getByRole('article', { name: source.name, exact: true });
  await expect(card).toContainText(source.en.cardSummary);
  await card.getByRole('button', { name: 'View details', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText(source.en.summary);
  await expect(page.getByRole('link', { name: 'Official website', exact: true })).toHaveAttribute('href', source.url);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toContainText(/Bahasa|Switch to English|Display language/);
  await expect(page.getByRole('button', { name: 'Reduce motion', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto('/calendar?lang=id');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Calendar');
  await page.getByRole('link', { name: 'Plans', exact: true }).click();
  await expect(page.getByRole('main')).toContainText('Sign in');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
