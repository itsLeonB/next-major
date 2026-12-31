import { expect, type Page } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
type Language = 'id' | 'en';
async function enterFromDetail(page: Page, lang: Language, name: string) {
  await page.goto(`/explore?lang=${lang}&q=${encodeURIComponent(name)}`);
  await catalogReady(page);
  await page
    .getByRole('article', { name, exact: true })
    .getByRole('button', { name: 'View details', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'Open scholarship calendar', exact: true })
    .click();
  await expect(page).toHaveURL(/\/calendar\?.*opportunity=/);
}

for (const lang of ['en'] as const) {
  test(
    'Opportunity entry selects the next official day and lets the visitor leave it: ' + lang,
    async ({ page }) => {
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await enterFromDetail(page, lang, 'Beasiswa LPDP');
      await expect(page.getByRole('searchbox')).toHaveValue('Beasiswa LPDP');
      const selected = page.getByRole('button', {
        name: '31 Jul 2026, 1 dated events',
        exact: true,
      });
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByText('Dates for your selected day', { exact: true })).toBeVisible();
      await expect(page.getByRole('status')).toContainText('31 Jul 2026');
      await expect(page.getByRole('article')).toHaveCount(1);
      await page.getByRole('button', { name: 'Show full month', exact: true }).click();
      await expect(selected).toHaveAttribute('aria-pressed', 'false');
      await expect(page.getByRole('heading', { name: 'July 2026', exact: true })).toBeFocused();
      await page.getByRole('button', { name: 'Next month', exact: true }).click();
      await expect(page.getByLabel('Month', { exact: true })).toHaveText('August');
      await expect(page.getByRole('searchbox')).toHaveValue('Beasiswa LPDP');
      await expect(page.getByRole('button', { name: 'Show full month', exact: true })).toHaveCount(
        0,
      );
    },
  );

  for (const entry of [
    {
      name: 'Japanese Government (MEXT) Scholarship',
      time: '2026-07-01',
      year: '2026',
      month: '7',
      count: 0,
    },
    { name: 'Beasiswa LPDP', time: '2026-08-01', year: '2026', month: '6', count: 1 },
    {
      name: 'Beasiswa LPDP',
      time: '2026-07-31',
      year: '2026',
      month: '7',
      count: 1,
      day: '31 Jul 2026',
    },
    {
      name: 'France Excellence Eiffel',
      time: '2026-07-01',
      year: '2027',
      month: '1',
      count: 1,
      day: '6 Jan 2027',
    },
  ]) {
    test(`Opportunity entry boundary: ${entry.name}, ${entry.time}, ${lang}`, async ({ page }) => {
      await page.clock.install({ time: new Date(entry.time + 'T05:00:00Z') });
      await enterFromDetail(page, lang, entry.name);
      await expect(page.getByRole('searchbox')).toHaveValue(entry.name);
      await expect(page.getByLabel('Year', { exact: true })).toHaveText(entry.year);
      await expect(page.getByLabel('Month', { exact: true })).toHaveText(
        new Date(2026, Number(entry.month) - 1, 1).toLocaleString('en-GB', { month: 'long' }),
      );
      await expect(page.getByRole('article')).toHaveCount(entry.count);
      await expect(page.getByRole('button', { name: 'Show full month', exact: true })).toHaveCount(
        entry.day ? 1 : 0,
      );
      if (entry.day) await expect(page.getByRole('status')).toContainText(entry.day);
      else
        await expect(page.getByRole('table').getByRole('button', { pressed: true })).toHaveCount(0);
    });
  }

  test(
    'explicit Calendar route choices override Opportunity entry defaults: ' + lang,
    async ({ page }) => {
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.goto(
        `/calendar?lang=${lang}&opportunity=lpdp&year=2026&month=4&q=KIP&country=indonesia&kind=official&day=2026-04-07`,
      );
      await expect(page.getByRole('searchbox')).toHaveValue('KIP');
      await expect(page.getByLabel('Month', { exact: true })).toHaveText('April');
      await expect(page.getByRole('status')).toContainText('7 Apr 2026');
      await expect(page.getByRole('article')).toHaveCount(2);
      await expect(page.getByRole('button', { name: 'Official', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(
        page.getByRole('button', { name: 'Remove filter Indonesia', exact: true }),
      ).toBeVisible();
      await page.goto(`/calendar?lang=${lang}&opportunity=lpdp&year=2027&month=2`);
      await expect(page.getByLabel('Year', { exact: true })).toHaveText('2027');
      await expect(page.getByLabel('Month', { exact: true })).toHaveText('February');
      await expect(page.getByRole('button', { name: 'Show full month', exact: true })).toHaveCount(
        0,
      );
      await expect(page.getByRole('article')).toHaveCount(0);
      await page.goto(`/calendar?lang=${lang}&opportunity=../outside`);
      await expect(page.getByRole('searchbox')).toHaveValue('');
      await expect(page.getByRole('article')).toHaveCount(3);
    },
  );

  test(
    'Opportunity entry retains the public name when Calendar has no records: ' + lang,
    async ({ page }) => {
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await enterFromDetail(page, lang, 'Djarum Beasiswa Plus');
      await expect(page.getByRole('searchbox')).toHaveValue('Djarum Beasiswa Plus');
      await expect(page.getByRole('article')).toHaveCount(0);
      await expect(page.getByLabel('Month', { exact: true })).toHaveText('July');
      await expect(page.getByRole('status')).toContainText('0 dates and references');
      for (const [id, name] of [
        ['clarendon', 'Clarendon Scholarships'],
        ['daad-epos', 'Development-Related Postgraduate Courses (EPOS)'],
        ['tokyo', 'Tokyo Undergraduate Scholarship'],
        ['mext', 'Japanese Government (MEXT) Scholarship'],
        ['chevening', 'Chevening Scholarship'],
        ['australia-awards', 'Australia Awards Scholarships — Indonesia'],
        ['sample-joint-award', 'Sample Joint Award'],
        ['adb-jsp', 'ADB–Japan Scholarship Program'],
      ] as const) {
        await page.goto(`/calendar?lang=${lang}&opportunity=${id}`);
        await expect(page.getByRole('searchbox')).toHaveValue(name);
        await expect(page.getByRole('article')).toHaveCount(0);
      }
    },
  );
}
