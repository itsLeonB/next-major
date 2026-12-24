import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
import calendar from '../assets/calendar_events.json' with { type: 'json' };
import programs from '../assets/programs.json' with { type: 'json' };
import { sql, publish } from './fixtures/public/control';
import { retryAfterRestore, withHeldHydration } from './fixtures/public-recovery';

const seed = () => publish('restore');

for (const lang of ['id', 'en'] as const) {
  test('public Calendar reads sourced official dates and reference months: ' + lang, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-03T05:00:00Z') });
    await page.goto('/calendar?lang=' + lang + '&year=2026&month=4');
    await expect(page.getByRole('heading', { name: lang === 'en' ? 'Calendar' : 'Kalender', exact: true })).toBeVisible();
    const expected = calendar.filter(event => event.kind === 'reference' ? event.year === 2026 && event.months?.includes(4) : event.start! <= '2026-04-30' && event.end! >= '2026-04-01');
    await expect(page.getByRole('article')).toHaveCount(expected.length);
    for (const source of expected) {
      const card = page.getByRole('article', { name: source.title[lang], exact: true });
      await expect(card.getByText(source.note[lang], { exact: true })).toBeVisible();
      await expect(card.getByRole('button', { name: programs.find(p => p.id === source.programId)!.name, exact: true })).toBeVisible();
      if (source.sourceUrl) await expect(card.getByRole('link', { name: lang === 'en' ? 'Check official source (new tab)' : 'Periksa sumber resmi (tab baru)' })).toHaveAttribute('href', source.sourceUrl);
      else await expect(card.getByText(source.sourceLabel[lang], { exact: false })).toContainText(lang === 'en' ? 'not rolled forward automatically' : 'tidak diperbarui otomatis');
      await expect(card.getByText(source.kind === 'reference' ? (lang === 'en' ? 'Reference month' : 'Referensi bulan') : (lang === 'en' ? 'Cycle closed' : 'Siklus sudah tutup'), { exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: lang === 'en' ? 'Next month' : 'Bulan berikutnya' }).click();
    await expect(page.getByLabel(lang === 'en' ? 'Month' : 'Bulan', { exact: true })).toHaveValue('5');
    await page.getByLabel(lang === 'en' ? 'Year' : 'Tahun', { exact: true }).selectOption('2027');
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(page.getByText(lang === 'en' ? 'No official dates or references for this selection.' : 'Belum ada jadwal atau referensi di pilihan ini.', { exact: true })).toBeVisible();
  });

  test('Calendar search, country choices, keyboard focus and day selection: ' + lang, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
    await page.goto('/calendar?lang=' + lang + '&year=2026&month=4');
    const filters = page.getByRole('button', { name: lang === 'en' ? 'Filters' : 'Filter', exact: true });
    await filters.focus(); await page.keyboard.press('Enter');
    await expect(filters).toBeFocused(); await expect(filters).toHaveAttribute('aria-expanded', 'true');
    await page.getByLabel(lang === 'en' ? 'Destination' : 'Negara tujuan', { exact: true }).selectOption('japan');
    await page.getByRole('button', { name: lang === 'en' ? 'Apply filters' : 'Terapkan filter', exact: true }).click();
    await expect(filters).toBeFocused();
    await expect(page.getByRole('status')).toContainText(lang === 'en' ? 'Filters applied.' : 'Filter diterapkan.');
    const source = calendar.filter(event => programs.find(p => p.id === event.programId)?.country === 'japan' && (event.kind === 'reference' ? event.months?.includes(4) : event.start! <= '2026-04-30' && event.end! >= '2026-04-01'));
    await expect(page.getByRole('article')).toHaveCount(source.length);
    await page.getByRole('button', { name: lang === 'en' ? 'Remove filter Japan' : 'Hapus filter Jepang', exact: true }).click();
    await expect(filters).toBeFocused();
    const input = page.getByRole('searchbox');
    await input.fill('KIP Kuliah'); await expect(input).toBeFocused();
    await expect(page.getByRole('article')).toHaveCount(2);
    await page.getByRole('button', { name: lang === 'en' ? '7 Apr 2026, 1 dated events' : '7 Apr 2026, 1 jadwal bertanggal', exact: true }).click();
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('article')).toHaveAccessibleName(calendar.find(event => event.id === 'kip-snbt-2026')!.title[lang]);
    await page.getByRole('button', { name: lang === 'en' ? 'Show full month' : 'Lihat sebulan', exact: true }).click();
    await expect(page.getByRole('heading', { name: lang === 'en' ? 'April 2026' : 'April 2026', exact: true })).toBeFocused();
    await page.getByRole('button', { name: lang === 'en' ? 'Clear filters' : 'Hapus filter', exact: true }).click();
    await expect(input).toBeFocused(); await expect(input).toHaveValue('');
    const official = page.getByRole('button', { name: lang === 'en' ? 'Official' : 'Resmi', exact: true });
    await official.focus(); await page.keyboard.press('Space'); await expect(official).toBeFocused();
    await expect(official).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('article').filter({ hasText: lang === 'en' ? '2026 PDF reference' : 'Referensi PDF 2026' }).first()).toBeVisible();
  });
}

test('all original records, precision, source pages and years remain visible through public month navigation', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T05:00:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=1');
  const seen = new Set<string>();
  for (const year of [...new Set(calendar.map(event => event.year))]) {
    await page.getByLabel('Year', { exact: true }).selectOption(String(year));
    for (let month = 1; month <= 12; month++) {
    await page.getByLabel('Month', { exact: true }).selectOption(String(month));
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    const expected = calendar.filter(event => event.kind === 'reference' ? event.year === year && event.months?.includes(month) : event.start! <= prefix + '-31' && (event.end || event.start)! >= prefix + '-01');
    await expect(page.getByRole('article')).toHaveCount(expected.length);
    for (const source of expected) {
      seen.add(source.id);
      const card = page.getByRole('article', { name: source.title.en, exact: true });
      await expect(card).toContainText(source.note.en);
      if (source.kind === 'reference') {
        await expect(card).toContainText('2026 PDF reference');
        await expect(card).toContainText('page ' + source.sourcePage);
        await expect(card).toContainText('2026');
        await expect(card).toContainText('3 Dec 2026');
      }
    }
  }
  }
  expect([...seen].sort()).toEqual(calendar.map(event => event.id).sort());
});

test('Calendar and related Opportunity entry points use the integrated public detail and login gate', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T05:00:00Z') });
  const errors: string[] = [], writes: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (request.url().includes('/_serverFn/') && request.method() !== 'GET') writes.push(request.url()); });
  await page.goto('/explore?lang=en');
  await catalogReady(page);
  await page.getByRole('article', { name: 'MEXT Scholarship', exact: true }).getByRole('button', { name: 'View details', exact: true }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Open scholarship calendar', exact: true }).click();
  await expect(page).toHaveURL(/\/calendar\?.*opportunity=mext/);
  await expect(page.getByRole('searchbox')).toHaveValue('MEXT Scholarship');
  await expect(page.getByLabel('Month', { exact: true })).toHaveValue(String(calendar.find(event => event.programId === 'mext')!.months![0]));
  const card = page.getByRole('article').first();
  const trigger = card.getByRole('button', { name: 'Opportunity details', exact: true });
  await trigger.focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Official website', exact: true })).toHaveAttribute('href', programs.find(p => p.id === 'mext')!.url);
  await page.keyboard.press('Escape'); await expect(trigger).toBeFocused();
  await card.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Sign in with an email code');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Calendar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Calendar', exact: true })).toHaveAttribute('aria-current', 'page');
  expect(writes).toEqual([]); expect(errors).toEqual([]);
});

test('language and app motion settings retain the selected public Calendar month', async ({ page }) => {
  await page.goto('/calendar?lang=en&year=2027&month=2&q=Swedish');
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('link', { name: 'Ganti ke Bahasa Indonesia', exact: true }).click();
  await page.getByRole('button', { name: 'Tutup', exact: true }).click();
  await expect(page.getByLabel('Tahun', { exact: true })).toHaveValue('2027');
  await expect(page.getByLabel('Bulan', { exact: true })).toHaveValue('2');
  await expect(page.getByRole('searchbox')).toHaveValue('Swedish');
  await page.getByRole('button', { name: 'Menu akun', exact: true }).click();
  await page.getByRole('button', { name: 'Kurangi animasi', exact: true }).click();
  await page.getByRole('button', { name: 'Tutup', exact: true }).click();
  await expect(page.getByLabel('Tahun', { exact: true })).toHaveValue('2027');
  await expect(page.getByLabel('Bulan', { exact: true })).toHaveValue('2');
  await expect(page.getByRole('searchbox')).toHaveValue('Swedish');
});

test('local midnight updates source status on the next interaction, without changing source dates', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-07-31T16:59:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=7&q=LPDP');
  const card = page.getByRole('article', { name: calendar.find(event => event.id === 'lpdp-round2-2026')!.title.en, exact: true });
  await expect(card).toContainText('Within application window');
  await page.clock.setSystemTime(new Date('2026-07-31T17:01:00Z'));
  await page.getByRole('button', { name: 'Official', exact: true }).click();
  await expect(card).toContainText('Cycle closed');
  await expect(card).toContainText('30 Jun 2026 – 31 Jul 2026');
});

test('missing Calendar documents report a localized error; retry reads the restored D1 publication', async ({ page, managedPublication: publish }) => {
  await page.goto('/support?lang=id');
  await sql("DELETE FROM catalog_documents WHERE id = 'calendar'");
  try {
    await page.getByRole('link', { name: 'Kalender', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Kalender tidak dapat dimuat.');
    await retryAfterRestore(page, 'Coba lagi', () => publish('restore'));
    await expect(page.getByRole('heading', { name: 'Kalender', exact: true })).toBeVisible();
  } finally { await publish('restore'); }
});

test('SSR missing Calendar document recovers during hydration without a retry click', async ({ page, managedPublication: publish }) => {
  await sql("DELETE FROM catalog_documents WHERE id = 'calendar'");
  try {
    await withHeldHydration(page, async release => {
      await page.goto('/calendar?lang=id', { waitUntil: 'commit' });
      await expect(page.getByRole('alert')).toContainText('Kalender tidak dapat dimuat.');
      await publish('restore');
      release();
      await expect(page.getByRole('heading', { name: 'Kalender', exact: true })).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
    });
  } finally { await publish('restore'); }
});

test('an empty published Calendar has a real empty state rather than fabricated dates', async ({ page }) => {
  await sql("UPDATE catalog_documents SET source = '[]' WHERE id = 'calendar'");
  try {
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await expect(page.getByRole('heading', { name: 'No official dates or references for this selection.', exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Next date/ })).toHaveCount(0);
  } finally { await seed(); }
});
