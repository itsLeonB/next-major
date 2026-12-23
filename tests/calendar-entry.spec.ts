import { expect, type Page } from '@playwright/test';
import { catalogReady, test } from './fixtures/clerk-mock/fixtures';
import programs from '../assets/programs.json' with { type: 'json' };
import calendar from '../assets/calendar_events.json' with { type: 'json' };

type Language = 'id' | 'en';
async function enterFromDetail(page: Page, lang: Language, name: string) {
  await page.goto(`/explore?lang=${lang}&q=${encodeURIComponent(name)}`);
  await catalogReady(page);
  await page.getByRole('article', { name, exact: true }).getByRole('button', { name: lang === 'en' ? 'View details' : 'Lihat detail', exact: true }).click();
  await page.getByRole('dialog').getByRole('link', { name: lang === 'en' ? 'Open scholarship calendar' : 'Buka kalender beasiswa', exact: true }).click();
  await expect(page).toHaveURL(/\/calendar\?.*opportunity=/);
}

for (const lang of ['id', 'en'] as const) {
  test('Opportunity entry selects the next official day and lets the visitor leave it: ' + lang, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
    await enterFromDetail(page, lang, 'Beasiswa LPDP');
    await expect(page.getByRole('searchbox')).toHaveValue('Beasiswa LPDP');
    const selected = page.getByRole('button', { name: lang === 'en' ? '31 Jul 2026, 1 dated events' : '31 Jul 2026, 1 jadwal bertanggal', exact: true });
    await expect(selected).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(lang === 'en' ? 'Dates for your selected day' : 'Jadwal untuk hari pilihanmu', { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toContainText('31 Jul 2026');
    await expect(page.getByRole('article')).toHaveCount(2);
    await page.getByRole('button', { name: lang === 'en' ? 'Show full month' : 'Lihat sebulan', exact: true }).click();
    await expect(selected).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('heading', { name: lang === 'en' ? 'July 2026' : 'Juli 2026', exact: true })).toBeFocused();
    await page.getByRole('button', { name: lang === 'en' ? 'Next month' : 'Bulan berikutnya', exact: true }).click();
    await expect(page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true })).toHaveValue('8');
    await expect(page.getByRole('searchbox')).toHaveValue('Beasiswa LPDP');
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Show full month' : 'Lihat sebulan', exact: true })).toHaveCount(0);
  });

  for (const entry of [
    { name: 'MEXT Scholarship', time: '2026-07-01', year: '2026', month: '5', count: 1 },
    { name: 'Beasiswa LPDP', time: '2026-08-01', year: '2026', month: '6', count: 1 },
    { name: 'Beasiswa LPDP', time: '2026-07-31', year: '2026', month: '7', count: 2, day: '31 Jul 2026' },
    { name: 'France Excellence Eiffel', time: '2026-07-01', year: '2027', month: '1', count: 1, day: '6 Jan 2027' },
  ]) {
    test(`Opportunity entry boundary: ${entry.name}, ${entry.time}, ${lang}`, async ({ page }) => {
      await page.clock.install({ time: new Date(entry.time + 'T05:00:00Z') });
      await enterFromDetail(page, lang, entry.name);
      await expect(page.getByRole('searchbox')).toHaveValue(entry.name);
      await expect(page.getByLabel(lang === 'en' ? 'Year' : 'Tahun', { exact: true })).toHaveValue(entry.year);
      await expect(page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true })).toHaveValue(entry.month);
      await expect(page.getByRole('article')).toHaveCount(entry.count);
      await expect(page.getByRole('button', { name: lang === 'en' ? 'Show full month' : 'Lihat sebulan', exact: true })).toHaveCount(entry.day ? 1 : 0);
      if (entry.day) await expect(page.getByRole('status')).toContainText(entry.day);
      else await expect(page.getByRole('table').getByRole('button', { pressed: true })).toHaveCount(0);
    });
  }

  test('explicit Calendar route choices override Opportunity entry defaults: ' + lang, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
    await page.goto(`/calendar?lang=${lang}&opportunity=lpdp&year=2026&month=4&q=KIP&country=indonesia&kind=official&day=2026-04-07`);
    await expect(page.getByRole('searchbox')).toHaveValue('KIP');
    await expect(page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true })).toHaveValue('4');
    await expect(page.getByRole('status')).toContainText('7 Apr 2026');
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Official' : 'Resmi', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Remove filter Indonesia' : 'Hapus filter Indonesia', exact: true })).toBeVisible();
    await page.goto(`/calendar?lang=${lang}&opportunity=lpdp&year=2027&month=2`);
    await expect(page.getByLabel(lang === 'en' ? 'Year' : 'Tahun', { exact: true })).toHaveValue('2027');
    await expect(page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true })).toHaveValue('2');
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Show full month' : 'Lihat sebulan', exact: true })).toHaveCount(0);
    await expect(page.getByRole('article')).toHaveCount(0);
    await page.goto(`/calendar?lang=${lang}&opportunity=../outside`);
    await expect(page.getByRole('searchbox')).toHaveValue('');
    await expect(page.getByRole('article')).toHaveCount(4);
  });

  test('Opportunity entry retains the public name when Calendar has no records: ' + lang, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
    await enterFromDetail(page, lang, 'Oxford Clarendon');
    await expect(page.getByRole('searchbox')).toHaveValue('Oxford Clarendon');
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true })).toHaveValue('7');
    await expect(page.getByRole('status')).toContainText(lang === 'en' ? '0 dates and references' : '0 jadwal dan referensi');
    const withoutRecords = programs.filter(p => p.type === 'scholarship' && !calendar.some(event => event.programId === p.id));
    expect(withoutRecords).toHaveLength(9);
    for (const source of withoutRecords.filter(p => p.id !== 'clarendon')) {
      await page.goto(`/calendar?lang=${lang}&opportunity=${source.id}`);
      await expect(page.getByRole('searchbox')).toHaveValue(source.name);
      await expect(page.getByRole('article')).toHaveCount(0);
    }
  });
}
