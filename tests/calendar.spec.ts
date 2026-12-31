import { chooseOption } from './helpers/select';
import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';
const registration = 'KIP Kuliah — account registration';
const snbp = 'KIP Kuliah — SNBP route selection';
const utbk = 'KIP Kuliah — UTBK-SNBT route selection';
const lpdp = 'LPDP — second-round applications';
const teladan = 'TELADAN 2027 — applications';
const prerequisite = 'SI — master’s application before scholarship';
const deadline = 'CSC submission deadline (end of day in Beijing)';
const kipUrl = 'https://kip-kuliah.kemdiktisaintek.go.id/';
const lpdpUrl = 'https://lpdp.kemenkeu.go.id/beasiswa/kebijakan-umum/';
const sources: Record<string, string> = {
  [registration]: kipUrl,
  [snbp]: kipUrl,
  [utbk]: kipUrl,
  [lpdp]: lpdpUrl,
  [deadline]: 'https://www.isd.pku.edu.cn/en/detail.php?id=819',
  [teladan]: 'https://www.tanotofoundation.org/teladan-2027/',
  [prerequisite]: 'https://study.example/si',
  'SI Global Professionals — scholarship applications': 'https://study.example/si',
  'Summer Award applications': 'https://study.example/summer',
  'September Award applications': 'https://study.example/september',
  'Winter Award applications': 'https://study.example/winter',
  'Year End Award applications': 'https://study.example/year-end',
  'Spring Award applications': 'https://study.example/spring',
  'Eiffel submission deadline': 'https://study.example/eiffel',
  Interview: 'https://study.example/atlas',
};
const april = [registration, utbk];

for (const lang of ['en'] as const) {
  test('public Calendar reads sourced dates without PDF estimates: ' + lang, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-03T05:00:00Z') });
    await page.goto('/calendar?lang=' + lang + '&year=2026&month=4');
    await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(april.length);
    for (const name of april) {
      const card = page.getByRole('article', { name, exact: true });
      await expect(card).toContainText('KIP Kuliah 2026');
      await expect(card.getByRole('button', { name: 'KIP Kuliah', exact: true })).toBeVisible();
      await expect(
        card.getByRole('link', { name: 'Check official source (new tab)' }),
      ).toHaveAttribute('href', kipUrl);
      await expect(card.getByText('Past', { exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.getByLabel('Month', { exact: true })).toHaveText('May');
    await page.getByRole('searchbox').fill('KIP Kuliah');
    await chooseOption(page.getByLabel('Year', { exact: true }), '2027');
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(
      page.getByText('No official dates or references for this selection.', { exact: true }),
    ).toBeVisible();
  });

  test(
    'Calendar search, country choices, keyboard focus and day selection: ' + lang,
    async ({ page }) => {
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.goto('/calendar?lang=' + lang + '&year=2026&month=4');
      const filters = page.getByRole('button', { name: 'Filters', exact: true });
      await filters.focus();
      await page.keyboard.press('Enter');
      await expect(filters).toBeFocused();
      await expect(filters).toHaveAttribute('aria-expanded', 'true');
      await chooseOption(page.getByLabel('Destination', { exact: true }), 'Indonesia');
      await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
      await expect(filters).toBeFocused();
      await expect(page.getByRole('status')).toContainText('Filters applied.');
      await expect(page.getByRole('article')).toHaveCount(april.length);
      await page.getByRole('button', { name: 'Remove filter Indonesia', exact: true }).click();
      await expect(filters).toBeFocused();
      const input = page.getByRole('searchbox');
      await input.fill('KIP Kuliah');
      await expect(input).toBeFocused();
      await expect(page.getByRole('article')).toHaveCount(2);
      await page.getByRole('button', { name: '7 Apr 2026, 2 dated events', exact: true }).click();
      await expect(page.getByRole('article')).toHaveCount(2);
      for (const name of april)
        await expect(page.getByRole('article', { name, exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Show full month', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'April 2026', exact: true })).toBeFocused();
      await page.getByRole('button', { name: 'Clear filters', exact: true }).click();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue('');
      const official = page.getByRole('button', { name: 'Official', exact: true });
      await official.focus();
      await page.keyboard.press('Space');
      await expect(official).toBeFocused();
      await expect(official).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('article').filter({ hasText: '2026 PDF reference' })).toHaveCount(
        0,
      );
    },
  );
}

test('only supported schedules appear in their original months and years', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T05:00:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=1');
  const yearEnd = 'Year End Award applications';
  const schedule: Record<string, string[][]> = {
    2026: [
      [],
      [registration, snbp],
      [registration, utbk, deadline],
      april,
      [registration],
      [registration, lpdp],
      [registration, lpdp, teladan],
      [registration, teladan, 'Summer Award applications'],
      [registration, teladan, 'September Award applications'],
      [registration, prerequisite],
      [registration, prerequisite, 'Winter Award applications'],
      [prerequisite, yearEnd],
    ],
    2027: [
      [prerequisite, yearEnd, 'Eiffel submission deadline'],
      [yearEnd, 'SI Global Professionals — scholarship applications'],
      [yearEnd, 'Spring Award applications'],
      ['Interview'],
      [],
      [],
      [],
      [],
      [],
      [],
      [],
      [],
    ],
  };
  for (const [year, months] of Object.entries(schedule)) {
    await chooseOption(page.getByLabel('Year', { exact: true }), year);
    for (const [index, names] of months.entries()) {
      await chooseOption(
        page.getByLabel('Month', { exact: true }),
        new Date(2026, Number(String(index + 1)) - 1, 1).toLocaleString('en-GB', { month: 'long' }),
      );
      await expect(page.getByRole('article')).toHaveCount(names.length);
      for (const name of names) {
        const card = page.getByRole('article', { name, exact: true });
        await expect(
          card.getByRole('link', { name: 'Check official source (new tab)' }),
        ).toHaveAttribute('href', sources[name]!);
        await expect(card).toContainText(name === deadline ? 'Checked 29 Nov 2026' : '3 Dec 2026');
        if (name === deadline) await expect(card).toContainText('17 Mar 2026');
      }
    }
  }
});

test('Calendar and related Opportunity entry points use the integrated public detail and login gate', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-03T05:00:00Z') });
  const errors: string[] = [],
    writes: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/_serverFn/') && request.method() !== 'GET')
      writes.push(request.url());
  });
  await page.goto('/explore?lang=en&q=LPDP');
  await catalogReady(page);
  await page
    .getByRole('article', { name: 'Beasiswa LPDP', exact: true })
    .getByRole('button', { name: 'View details', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: 'Open scholarship calendar', exact: true })
    .click();
  await expect(page).toHaveURL(/\/calendar\?.*opportunity=lpdp/);
  await expect(page.getByRole('searchbox')).toHaveValue('Beasiswa LPDP');
  await expect(page.getByLabel('Month', { exact: true })).toHaveText('June');
  const card = page.getByRole('article').first();
  const trigger = card.getByRole('button', { name: 'Opportunity details', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('dialog').getByRole('link', { name: 'Official website', exact: true }),
  ).toHaveAttribute('href', lpdpUrl);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await card.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Sign in with an email code');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Calendar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Calendar', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test('English-only preferences and app motion retain the selected public Calendar month', async ({
  page,
}) => {
  await page.goto('/calendar?lang=en&year=2027&month=2&q=Swedish');
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await expect(page.getByRole('link', { name: /Bahasa|Switch to English/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByLabel('Year', { exact: true })).toHaveText('2027');
  await expect(page.getByLabel('Month', { exact: true })).toHaveText('February');
  await expect(page.getByRole('searchbox')).toHaveValue('Swedish');
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Reduce motion', exact: true }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByLabel('Year', { exact: true })).toHaveText('2027');
  await expect(page.getByLabel('Month', { exact: true })).toHaveText('February');
  await expect(page.getByRole('searchbox')).toHaveValue('Swedish');
});

test('local midnight updates source status on the next interaction, without changing source dates', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-07-31T16:59:00Z') });
  await page.goto('/calendar?lang=en&year=2026&month=7&q=LPDP');
  const card = page.getByRole('article', { name: lpdp, exact: true });
  await expect(card).toContainText('Includes today');
  await page.clock.setSystemTime(new Date('2026-07-31T17:01:00Z'));
  await page.getByRole('button', { name: 'Official', exact: true }).click();
  await expect(card).toContainText('Past');
  await expect(card).toContainText('30 Jun 2026 – 31 Jul 2026');
});

test('a Scholarship with no Milestones has a real empty state', async ({ page }) => {
  await page.goto('/calendar?lang=en&year=2026&month=7&q=MEXT');
  await expect(
    page.getByRole('heading', {
      name: 'No official dates or references for this selection.',
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Next date/ })).toHaveCount(0);
});
