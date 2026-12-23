import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';

for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
  for (const lang of ['id', 'en']) {
    test('Calendar uses the actual pre-port date grid: ' + size + ' ' + lang, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.goto(`/calendar?lang=${lang}&year=2026&month=7`);
      await expect(page.getByRole('article').first()).toBeVisible();
      await page.evaluate(async () => { await document.fonts.ready; (document.activeElement as HTMLElement | null)?.blur(); });
      const captureGrid = async (state: string) => {
        await page.mouse.move(0, 0);
        const grid = page.getByRole('table');
        await grid.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
        // Match the reference capture's integer raster origin, not the surrounding private controls.
        await grid.evaluate(element => { const y = element.getBoundingClientRect().y, style = (element as HTMLElement).style; style.position = 'relative'; style.top = `${Math.floor(y) - y}px`; });
        try { await expect(grid).toHaveScreenshot(['calendar', `${size}-${lang}-${state}-grid.png`]); }
        finally { await grid.evaluate(element => { const style = (element as HTMLElement).style; style.removeProperty('position'); style.removeProperty('top'); }); }
      };
      await captureGrid('initial');
      await page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true }).selectOption('4');
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await captureGrid('reference');
      await page.getByRole('button', { name: lang === 'en' ? '7 Apr 2026, 1 dated events' : '7 Apr 2026, 1 jadwal bertanggal', exact: true }).click();
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await captureGrid('selected');
      await page.getByLabel(lang === 'en' ? 'Year' : 'Tahun', { exact: true }).selectOption('2027');
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await captureGrid('empty');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}
