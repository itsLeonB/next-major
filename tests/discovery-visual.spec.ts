import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import programs from '../assets/programs.json' with { type: 'json' };

for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
  for (const lang of ['id', 'en']) {
    test(`complete public page states match the actual pre-port build: ${size}-${lang}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      const capture = async (state: string) => {
        await page.clock.fastForward(4500);
        await page.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); (document.activeElement as HTMLElement | null)?.blur(); });
        await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).filter(img => img.getBoundingClientRect().top < innerHeight && img.getBoundingClientRect().bottom > 0).map(img => img.decode())); });
        await expect.soft(page).toHaveScreenshot(['discovery', `${size}-${lang}-${state}.png`], { fullPage: true, threshold: 0.2, maxDiffPixelRatio: 0.005, maxDiffPixels: undefined });
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), state + ': no page overflow').toBe(true);
      };
      const initial = async () => {
        await page.goto('/explore?lang=' + lang);
        await expect(page.getByRole('article')).toHaveCount(Math.min(12, programs.length));
      };
      await initial(); await capture('initial');
      await page.getByRole('button', { name: lang === 'en' ? 'Filters' : 'Filter', exact: true }).click(); await capture('filters');
      await page.getByLabel(lang === 'en' ? 'Destination' : 'Negara tujuan', { exact: true }).selectOption('japan');
      await page.getByLabel(lang === 'en' ? 'Degree level' : 'Jenjang studi', { exact: true }).selectOption('S2');
      await page.getByLabel(lang === 'en' ? 'Sort results' : 'Urutkan hasil', { exact: true }).selectOption('qs');
      await page.getByRole('button', { name: lang === 'en' ? 'Apply filters' : 'Terapkan filter', exact: true }).click();
      await expect(page.getByRole('form')).not.toBeVisible();
      await expect(page.getByRole('status')).toHaveText(`${programs.filter(p => p.country === 'japan' && p.levels.some(level => level === 'S2')).length} ${lang === 'en' ? 'opportunities' : 'peluang'}`); await capture('filtered');
      await page.getByRole('button', { name: lang === 'en' ? 'Clear all' : 'Hapus semua', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText(`${programs.length} ${lang === 'en' ? 'opportunities' : 'peluang'}`);
      await page.getByRole('searchbox').fill('MEXT');
      const mextCount = programs.filter(p => [p.name, p.provider, p.summary, p.en.provider, p.en.summary].join(' ').toLowerCase().includes('mext')).length;
      await expect(page.getByRole('status')).toHaveText(`${mextCount} ${lang === 'en' ? mextCount === 1 ? 'opportunity' : 'opportunities' : 'peluang'}`);
      await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
      await expect(page.getByRole('dialog').getByRole('link', { name: lang === 'en' ? 'Official website' : 'Situs resmi', exact: true })).toBeVisible(); await capture('scholarship-detail');
      await page.keyboard.press('Escape');
      await page.getByRole('searchbox').fill('Massachusetts Institute');
      await expect(page.getByRole('article')).toHaveCount(1);
      await expect(page.getByRole('article')).toHaveAccessibleName('Massachusetts Institute of Technology (MIT)');
      await page.getByRole('article').getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
      await expect(page.getByRole('dialog').getByRole('link', { name: lang === 'en' ? 'Official website' : 'Situs resmi', exact: true })).toBeVisible(); await capture('university-detail');
      await page.keyboard.press('Escape');
      await page.getByRole('searchbox').fill('');
      await expect(page.getByRole('article')).toHaveCount(Math.min(12, programs.length));
      await page.getByRole('article').nth(0).getByRole('checkbox').check();
      await page.getByRole('article').nth(1).getByRole('checkbox').check();
      await page.getByRole('button', { name: lang === 'en' ? 'Compare (2)' : 'Bandingkan (2)', exact: true }).click();
      await expect(page.getByRole('table')).toBeVisible(); await capture('comparison');
      await page.keyboard.press('Escape');
      await page.getByRole('searchbox').fill('no-such-opportunity-2026');
      await expect(page.getByRole('article')).toHaveCount(0); await capture('empty');
      await page.getByRole('button', { name: lang === 'en' ? 'Destinations' : 'Negara tujuan', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible(); await capture('destinations');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: lang === 'en' ? 'Clear comparison selection' : 'Bersihkan pilihan perbandingan', exact: true }).click();
      await capture('empty-clean');
      await expect(page.locator('img[src="/assets/discovery/majo-rest.svg"]')).toHaveScreenshot(['discovery', `${size}-${lang}-empty-art.png`], { threshold: 0.3, maxDiffPixelRatio: 0.003, maxDiffPixels: undefined });
    });
  }
}
