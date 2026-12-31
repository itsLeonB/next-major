import { chooseOption } from './helpers/select';
import { expect, test } from './fixtures/public/fixtures';

for (const width of [390])
  test('Round terms, Route deadlines and independent evidence at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/explore?q=Commonwealth&detail=commonwealth-masters');
    const dialog = page.getByRole('dialog');
    const past = dialog.getByRole('region', { name: 'Sample 2024 award' });
    await expect(past).toBeVisible();
    await expect(past.getByText('Application status: Closed', { exact: true })).toBeVisible();
    await expect(dialog).not.toContainText('No upcoming Application Round');
    for (const text of [
      'Application window: 2023-10-01 to 2023-12-31',
      'Study intake: 2024-09',
      'Final-year students',
      'Tuition only',
      'Transcript',
      'Reference letter',
      'Panel review',
      'Round facts: Confirmed',
      'Last checked: 2023-10-15',
      'Last successful official verification: 2023-10-12',
    ])
      await expect(past).toContainText(text);
    await expect(past.getByRole('link', { name: 'Official announcement 1' })).toHaveAttribute(
      'href',
      'https://provider.example/announcement',
    );
    const embassy = past.getByRole('region', { name: 'Embassy' });
    await expect(embassy).toContainText('Local endorsement');
    await expect(embassy).toContainText('Deadline: 2023-11-01');
    await expect(embassy).toContainText('Route facts: Unconfirmed');
    await expect(embassy).toContainText(
      'Secondary evidence — check official sources before acting.',
    );
    await expect(embassy).toContainText('Last checked: 2023-10-16');
    await expect(embassy).not.toContainText('Last successful official verification');
    const university = past.getByRole('region', { name: 'University' });
    await expect(university).toContainText('Application status: Unknown');
    await expect(university).not.toContainText('Application status: Closed');
    await expect(university).toContainText('Supervisor approval');
    await expect(university).toContainText('Deadline: 2023-12-10');
    await expect(university).toContainText('Route facts: Conflicting sources');
    await expect(university).toContainText('Last checked: 2023-11-22');
    await expect(university).toContainText('Last successful official verification: 2023-11-10');
    await expect(university).toContainText('Deadline — prior value retained: 2023-12-10');
    await expect(university.getByRole('link').filter({ hasText: '2023-12-11' })).toHaveAttribute(
      'href',
      'https://provider.example/deadlines',
    );
    await expect(university.getByRole('link').filter({ hasText: '2023-12-14' })).toHaveAttribute(
      'href',
      'https://provider.example/faq',
    );
    const later = dialog.getByRole('region', { name: 'Sample 2025 award' });
    await expect(later).toContainText('Application window: Unknown');
    await expect(later).toContainText('Study intake: Unknown');
    await expect(later).toContainText('Round facts: Conflicting sources');
    await expect(later).toContainText('Funding — prior value retained: Travel grant');
    await expect(later.getByRole('link').filter({ hasText: 'Full travel costs' })).toHaveAttribute(
      'href',
      'https://provider.example/guide',
    );
    await expect(later.getByRole('link').filter({ hasText: 'Half travel costs' })).toHaveAttribute(
      'href',
      'https://provider.example/fees',
    );
    await expect(later).toContainText('Application status: Unknown');
    await expect(later).toContainText('Rolling — prior value retained: false');
    await expect(later).toContainText('Documents — prior value retained: Passport, Transcript');
    await expect(later.getByRole('link', { name: 'Round facts Rolling claim 1' })).toContainText(
      'true',
    );
    await expect(later.getByRole('link', { name: 'Round facts Documents claim 2' })).toContainText(
      'Transcript',
    );
    await expect(later).not.toContainText('Panel review');
    await page.goto('/explore?q=Oxford&detail=oxford-graduate');
    const admission = dialog.getByRole('region', { name: 'Sample 2024 admission' });
    await expect(admission).toContainText('Round facts: Unconfirmed');
    await expect(admission).toContainText(
      'Secondary evidence — check official sources before acting.',
    );
    await expect(dialog).not.toContainText('Sample 2024 award');
  });

test('Calendar keeps SI milestone dates distinct from the scholarship cutoff', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-10T05:00:00Z') });
  await page.goto('/calendar?year=2027&month=1&opportunity=si-global-professionals');
  const round = page.getByRole('region', { name: 'SI Global Professionals 2027' });
  const prerequisite = page.getByRole('article', {
    name: 'SI — master’s application before scholarship',
  });
  await expect(round).toContainText('Application status: Upcoming');
  await expect(prerequisite).toContainText('Includes today');
  await page.getByRole('button', { name: '10 Jan 2027, 1 dated events' }).click();
  await expect(page.getByText('Dates for your selected day', { exact: true })).toBeVisible();
  await expect(prerequisite.getByRole('button', { name: 'Download .ics' })).toBeEnabled();

  await page.clock.setSystemTime(new Date('2027-02-24T13:57:00Z'));
  await page.goto('/calendar?year=2027&month=2&opportunity=si-global-professionals');
  await expect(round).toContainText('Application status: Open');
  await page.clock.pauseAt(new Date('2027-02-24T13:58:00Z'));
  await page.clock.fastForward(60_000);
  await expect(round).toContainText('Application status: Closed');
  const scholarship = page.getByRole('article', {
    name: 'SI Global Professionals — scholarship applications',
  });
  await expect(scholarship).toContainText('14:59 CET');
  await expect(scholarship).toContainText('Includes today');
  await expect(scholarship).not.toContainText('Within application window');
});

test('Calendar keeps historical scholarship windows separate from prerequisites and PDF estimates', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2028-01-01T12:00:00Z') });
  await page.goto('/explore?detail=si-global-professionals');
  const round = page.getByRole('region', { name: 'SI Global Professionals 2027' });
  await expect(round).toContainText('Application status: Closed');
  await expect(round).toContainText('Application window: 2027-02-08 to 2027-02-24 14:59 CET');
  await expect(round).toContainText('Last checked: 2026-12-03');
  await expect(round).not.toContainText('Last successful official verification');
  await page.goto('/calendar?year=2027&month=1&opportunity=si-global-professionals');
  await page.getByRole('button', { name: '15 Jan 2027, 1 dated events', exact: true }).click();
  await expect(round).toContainText(
    'SI — master’s application before scholarship: 2026-10-16 to 2027-01-15',
  );
  await page.goto('/calendar?year=2027&month=2&opportunity=si-global-professionals');
  await expect(
    page.getByRole('button', { name: '24 Feb 2027, 1 dated events', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Download this month’s dates (.ics)' }),
  ).toBeEnabled();
  await expect(
    page.getByRole('status').filter({ hasText: '1 dates and references' }),
  ).toBeVisible();
  await page.goto('/calendar?year=2026&month=2&opportunity=chinese-government-scholarship');
  await expect(page.getByText('No official dates or references for this selection.')).toBeVisible();
});

test('evidence link names include visible facts and hostnames', async ({ page }) => {
  await page.goto('/explore?detail=commonwealth-masters');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('listitem').filter({ hasText: 'Official source' }).first(),
  ).toBeVisible();
  await expect(
    dialog.getByRole('listitem').filter({ hasText: 'Secondary source' }).first(),
  ).toBeVisible();
  const sources = dialog.getByRole('link', { name: / source \d+/ });
  const claims = dialog.getByRole('link', { name: / claim \d+/ });
  expect(await sources.count()).toBeGreaterThan(0);
  expect(await claims.count()).toBeGreaterThan(0);
  for (const link of [...(await sources.all()), ...(await claims.all())]) {
    const visible = (await link.innerText()).replace(/\s+/g, ' ').trim();
    await expect
      .soft(link)
      .toHaveAccessibleName(new RegExp(visible.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), {
        timeout: 300,
      });
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
});

test('Calendar marks confirmed days but never invents a day for partial dates', async ({
  page,
}) => {
  await page.goto('/calendar?year=2030&month=7&q=Interviews');
  const award = page.getByRole('region', { name: 'Sample rolling award' });
  for (const day of [2, 3, 5]) {
    const date = page.getByRole('button', { name: day + ' Jul 2030, 1 dated events', exact: true });
    await date.click();
    await expect(date).toHaveAttribute('aria-pressed', 'true');
    await expect(award).toContainText('Interviews: 2030-07-02 to 2030-07-05');
    await expect(page.getByRole('region', { name: 'Sample 2024 award' })).toHaveCount(0);
  }
  await page.getByRole('button', { name: '6 Jul 2030, 0 dated events', exact: true }).click();
  await expect(award).toHaveCount(0);
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(
    page.getByRole('button', { name: '1 Aug 2030, 0 dated events', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sample rolling award' })).toContainText(
    'Results: 2030-08',
  );
});

test('Calendar offers reference years without inventing days or downloads', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-01T00:00:00Z'));
  await page.goto('/calendar?year=2030&month=1&q=Placement');
  const year = page.getByLabel('Year', { exact: true });
  await year.click();
  for (const option of ['2033', '2032'])
    await expect(page.getByRole('option', { name: option, exact: true })).toHaveCount(1);
  await page.keyboard.press('Escape');
  await chooseOption(year, '2033');
  await expect(
    page.getByRole('button', { name: '1 Jan 2033, 0 dated events', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Download this month’s dates (.ics)' }),
  ).toBeDisabled();
});

test('Calendar counts partial periods once per covered month without marking days', async ({
  page,
}) => {
  for (const [year, month, count] of [
    [2030, 6, 0],
    [2030, 7, 1],
    [2030, 8, 1],
    [2030, 9, 1],
    [2030, 10, 0],
    [2030, 12, 1],
    [2031, 1, 1],
    [2031, 2, 1],
    [2032, 6, 1],
    [2033, 1, 1],
    [2033, 3, 0],
  ] as const) {
    await page.goto(`/calendar?year=${year}&month=${month}&q=Direct%20admission`);
    await expect(page.getByRole('region', { name: 'Direct admission' })).toContainText(
      'Summer assessment: 2030-07 to 2030-09',
    );
    await expect(page.getByText('No official dates or references for this selection.')).toHaveCount(
      1 - count,
    );
    await expect(
      page.getByRole('status').filter({ hasText: `${count} dates and references` }),
    ).toHaveCount(1);
    await expect(page.getByRole('button', { name: /, [1-9]\d* dated events/ })).toHaveCount(0);
  }
});

test('Calendar counts a future Round once across its window and milestones', async ({ page }) => {
  await page.clock.install({ time: new Date('2030-06-01T12:00:00Z') });
  await page.goto('/calendar?year=2030&month=7');
  await expect(
    page.getByRole('button', { name: '2 Jul 2030, 1 dated events', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('1 active or upcoming official schedules', { exact: true }),
  ).toBeVisible();
});

test('Calendar keeps partial and undated references off the grid', async ({ page }) => {
  for (const [year, q, label] of [
    [2030, 'Results', 'Results: 2030-08'],
    [2031, '', 'Orientation: 2031'],
    [2032, 'Award ceremony', 'Award ceremony: Unknown'],
  ] as const) {
    await page.goto('/calendar?year=' + year + '&month=8&q=' + encodeURIComponent(q));
    await expect(page.getByRole('region', { name: 'Sample rolling award' })).toContainText(label);
    await expect(
      page.getByRole('button', { name: '1 Aug ' + year + ', 0 dated events', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('No official dates or references for this selection.')).toHaveCount(
      0,
    );
  }
});

test.use({ timezoneId: 'America/Los_Angeles' });
for (const path of [
  '/explore?detail=commonwealth-masters',
  '/calendar?opportunity=commonwealth-masters',
]) {
  test('published precision and live Tokyo boundaries in ' + path, async ({ page }) => {
    await page.clock.install({ time: new Date('2030-06-30T23:58:00Z') });
    await page.goto(path);
    if (path.startsWith('/calendar')) {
      await expect(page.getByRole('article', { name: 'Interviews' })).toBeVisible();
      await page.getByRole('button', { name: 'Show full month', exact: true }).click();
    }
    const round = page.getByRole('region', { name: 'Sample rolling award' });
    const disputed = page
      .getByRole('region', { name: 'Sample 2024 award' })
      .getByRole('region', { name: 'University', exact: true });
    await expect(disputed).toContainText('Application status: Unknown');
    await expect(disputed).toContainText('Deadline — prior value retained: 2023-12-10');
    await expect(disputed.getByRole('link').filter({ hasText: '2023-12-11' })).toHaveAttribute(
      'href',
      'https://provider.example/deadlines',
    );
    await expect(disputed.getByRole('link').filter({ hasText: '2023-12-14' })).toHaveAttribute(
      'href',
      'https://provider.example/faq',
    );
    const status = round
      .getByRole('paragraph')
      .filter({ hasText: /^Application status:/ })
      .first();
    await expect(status).toHaveText('Application status: Upcoming');
    for (const label of [
      'Rolling admissions',
      '2030-07-01 09:00 Asia/Tokyo to 2030-07-01 10:00 Asia/Tokyo',
      'Interviews: 2030-07-02 to 2030-07-05',
      'Results: 2030-08',
    ])
      await expect(round).toContainText(label);
    const direct = round.getByRole('region', { name: 'Direct' });
    for (const label of [
      'Rolling admissions',
      'Application status: Unknown',
      'Orientation: 2031',
      'Final review: 2030-09 to Unknown',
      'Award ceremony: Unknown',
    ])
      await expect(direct).toContainText(label);
    await expect(direct).not.toContainText('2031-');
    await page.clock.pauseAt(new Date('2030-06-30T23:59:00Z'));
    await page.clock.fastForward(60_000);
    await expect(status).toHaveText('Application status: Open');
    await page.clock.fastForward(3_600_000);
    await expect(status).toHaveText('Application status: Closed');
    const local = round.getByRole('region', { name: 'Local' });
    await expect(local).toContainText('Application status: Unknown');
    await page.clock.fastForward(40 * 86_400_000);
    await expect(local).toContainText('Application status: Open');
    await expect(direct).toContainText('Application status: Unknown');
  });
}
