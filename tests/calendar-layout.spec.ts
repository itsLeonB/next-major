import { expect, type Locator } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import layouts from './reference/calendar/layout.json' with { type: 'json' };

for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
  for (const lang of ['id', 'en']) {
    test('public Calendar type, spacing, artwork and status colors match the source: ' + size + ' ' + lang, async ({ page }) => {
      await page.setViewportSize(viewport); await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.goto(`/calendar?lang=${lang}&year=2026&month=7`);
      const compare = async (state: 'initial' | 'expired' | 'empty') => {
        await expect(page.getByRole('heading', { name: lang === 'en' ? 'Calendar' : 'Kalender', exact: true })).toBeVisible();
        const card = page.getByRole('article').first();
        const expected = layouts[`${size}-${lang}-${state}` as keyof typeof layouts] as Record<string, Record<string, string>>;
        const regions: Record<string, Locator> = {
          heading: page.getByRole('heading', { name: lang === 'en' ? 'Calendar' : 'Kalender', exact: true }),
          description: page.locator('.calendar-header p').first(), mascot: page.locator('.calendar-mascot'),
          search: page.locator('.calendar-search-line'), input: page.getByRole('searchbox'),
          month: page.locator('.calendar-month-bar'), jump: page.locator('.calendar-jump-row'),
          select: page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true }),
          ...(state === 'empty' ? { empty: page.getByRole('heading', { name: lang === 'en' ? 'No official dates or references for this selection.' : 'Belum ada jadwal atau referensi di pilihan ini.', exact: true }).locator('..') } : {
            record: card, title: card.getByRole('heading', { level: 3 }), date: card.locator('p').nth(1), note: card.locator('p').nth(2),
            provenance: card.locator('.calendar-provenance'), status: card.getByText(state === 'expired' ? (lang === 'en' ? 'Cycle closed' : 'Siklus sudah tutup') : (lang === 'en' ? 'Within application window' : 'Dalam periode pendaftaran'), { exact: true }),
          }),
        };
        for (const [name, region] of Object.entries(regions)) {
          const keys = Object.keys(expected[name]!);
          const actual = await region.evaluate((element, keys) => {
            const style = getComputedStyle(element); return Object.fromEntries(keys.map(key => [key, style[key as keyof CSSStyleDeclaration]]));
          }, keys);
          expect.soft(actual, `${state}: ${name}`).toEqual(expected[name]);
        }
        await page.evaluate(async () => { window.scrollTo({ top: 0, behavior: 'instant' }); (document.activeElement as HTMLElement | null)?.blur(); await document.fonts.ready; await Promise.all(Array.from(document.images).map(image => image.decode().catch(() => {}))); });
        await page.screenshot({ path: `/tmp/next-major-spec-1/issue-10-maintained/${size}-${lang}-${state}.png`, fullPage: true, animations: 'disabled' });
      };
      await compare('initial');
      await page.clock.setSystemTime(new Date('2026-12-03T05:00:00Z'));
      await page.getByRole('button', { name: lang === 'en' ? 'Official' : 'Resmi', exact: true }).click();
      await compare('expired');
      await page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true }).selectOption('4');
      await page.getByLabel(lang === 'en' ? 'Year' : 'Tahun', { exact: true }).selectOption('2027');
      await compare('empty');
    });
  }
}
