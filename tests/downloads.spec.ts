import { setMotionCookie } from './fixtures/motion';
import { expect, type Download } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import { readFile } from 'node:fs/promises';

async function bytes(download: Download) {
  expect(await download.failure()).toBeNull();
  return readFile((await download.path())!, 'utf8');
}
test('Calendar note search shows the same period on the card, grid and monthly download', async ({
  page,
}) => {
  await page.goto('/calendar?year=2027&month=2&q=14%3A59');
  const card = page.getByRole('article').filter({ hasText: '14:59 CET' });
  await expect(card.getByRole('button', { name: 'Download .ics' })).toBeEnabled();
  await expect(
    page.getByRole('button', { name: '24 Feb 2027, 1 dated events', exact: true }),
  ).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download this month’s dates (.ics)' }).click();
  const file = (await bytes(await pending)).replace(/\r\n[ \t]/g, '');
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(file).toContain('DTSTART;VALUE=DATE:20270208\r\nDTEND;VALUE=DATE:20270225');
  expect(file).toContain('14:59 CET');
});

test('Catalog-only Calendar download includes confirmed dates once with their official source', async ({
  page,
}) => {
  const month = page.getByRole('button', { name: 'Download this month’s dates (.ics)' });
  await page.goto('/calendar?year=2030&month=7&q=Interviews');
  await expect(month).toBeEnabled();
  const pending = page.waitForEvent('download');
  await month.click();
  const file = (await bytes(await pending)).replace(/\r\n[ \t]/g, '');
  const ids = file.match(/^UID:nextmajor-calendar-catalog_[a-z0-9_-]+@nextmajor\.local/gm);
  expect(new Set(ids).size).toBe(3);
  expect(file).toContain(
    'UID:nextmajor-calendar-catalog_commonwealth-masters_2030__milestone0049006e00740065007200760069006500770073@nextmajor.local',
  );
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  expect(file).toContain('DTSTART;VALUE=DATE:20300702\r\nDTEND;VALUE=DATE:20300706');
  expect(file).toContain('Interviews');
  expect(file).toContain('09:00 Asia/Tokyo');
  expect(file).toContain('10:00 Asia/Tokyo');
  expect(file.match(/^URL:https:\/\/provider\.example\/rolling/gm)).toHaveLength(3);
  expect(file).not.toMatch(/Personal|Results|Orientation/);
  await page.goto('/calendar?year=2023&month=12&q=Commonwealth');
  const december = page.waitForEvent('download');
  await month.click();
  const closing = (await bytes(await december)).replace(/\r\n[ \t]/g, '');
  expect(closing.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(closing).toContain('DTSTART;VALUE=DATE:20231231');
  expect(closing).not.toContain('20231210');
  for (const [year, monthNumber] of [
    [2023, 11],
    [2030, 8],
  ]) {
    await page.goto('/calendar?year=' + year + '&month=' + monthNumber + '&q=Commonwealth');
    await expect(month).toBeDisabled();
  }
});

for (const lang of ['en'] as const)
  for (const width of [390, 1440])
    test(`public Calendar downloads approved Milestones and local dates without private data: ${width}-${lang}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
      await page.goto(`/calendar?lang=${lang}&year=2026&month=7`);
      const monthButton = page.getByRole('button', {
        name: 'Download this month’s dates (.ics)',
        exact: true,
      });
      await expect(monthButton).toBeEnabled();
      await page.evaluate(() => document.fonts.ready);
      for (const [selector, name] of [
        ['.calendar-export-row', 'calendar-controls'],
        ['.calendar-footnote', 'footnote'],
      ]) {
        const element = page.locator(selector);
        await element.evaluate((element) =>
          element.scrollIntoView({ block: 'center', behavior: 'instant' }),
        );
        await element.evaluate((element) => {
          const y = element.getBoundingClientRect().y;
          (element as HTMLElement).style.position = 'relative';
          (element as HTMLElement).style.top = `${Math.floor(y) - y}px`;
        });
        await expect(element).toHaveScreenshot([
          'reference',
          'downloads',
          `${width}-${lang}-${name}.png`,
        ]);
      }
      const downloads: Download[] = [];
      page.on('download', (download) => downloads.push(download));
      let pending = page.waitForEvent('download');
      await monthButton.click();
      let file = await pending;
      expect(file.suggestedFilename()).toBe(`NextMajor_Calendar_2026-07.ics`);
      const content = await bytes(file);
      expect(content).toBe(
        await readFile(`tests/reference/downloads/public-${lang}-month.ics`, 'utf8'),
      );
      expect(content).not.toMatch(
        /Personal target|Target pribadi|Personal task|Tugas pribadi|Personal event|Acara pribadi|UID:.*reference/,
      );
      expect(content).toContain('DTSTART;VALUE=DATE:20260630\r\nDTEND;VALUE=DATE:20260801');
      const feedback = page
        .getByRole('status')
        .filter({ hasText: 'The calendar file is ready to import into your calendar app.' });
      await expect(feedback).toBeVisible();
      expect((await feedback.boundingBox())!.width).toBeGreaterThan(100);
      expect((await feedback.boundingBox())!.height).toBeGreaterThan(40);
      expect(await feedback.evaluate((element) => getComputedStyle(element).animationName)).toBe(
        'none',
      );
      if (width === 1440) {
        // Isolate transparent rounded corners from unrelated page content, as in the legacy capture.
        await feedback.locator('..').evaluate((element) => {
          (element as HTMLElement).style.background = '#f0f2f2';
        });
        await expect(feedback).toHaveScreenshot([
          'reference',
          'downloads',
          `${width}-${lang}-feedback.png`,
        ]);
      }
      pending = page.waitForEvent('download');
      await page
        .getByRole('article')
        .first()
        .getByRole('button', { name: 'Download .ics', exact: true })
        .click();
      file = await pending;
      expect(await bytes(file)).toBe(
        await readFile(`tests/reference/downloads/public-${lang}-one.ics`, 'utf8'),
      );
      expect(file.suggestedFilename()).toBe(`NextMajor_Calendar_2026-07.ics`);
      await page.getByLabel('Year', { exact: true }).selectOption('2027');
      await expect(monthButton).toBeDisabled();
      expect(downloads).toHaveLength(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
for (const [motion, reducedMotion] of [
  ['on', 'no-preference'],
  ['off', 'no-preference'],
  ['on', 'reduce'],
] as const)
  test(`download feedback keeps legacy reveal/timer and app/OS motion: ${motion}-${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
    await setMotionCookie(page, motion);
    await page.goto(`/calendar?lang=en&year=2026&month=7`);
    const pending = page.waitForEvent('download');
    await page
      .getByRole('button', { name: 'Download this month’s dates (.ics)', exact: true })
      .click();
    expect(await bytes(await pending)).toContain('BEGIN:VCALENDAR');
    const status = page
      .getByRole('status')
      .filter({ hasText: 'The calendar file is ready to import into your calendar app.' });
    await expect(status).toBeVisible();
    const style = await status.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        name: style.animationName,
        duration: style.animationDuration,
        easing: style.animationTimingFunction,
      };
    });
    if (motion === 'on' && reducedMotion === 'no-preference')
      expect(style).toEqual({
        name: 'reveal',
        duration: '0.22s',
        easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
      });
    else expect(style.name).toBe('none');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.clock.runFor(4201);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(status).toHaveCount(0);
  });
for (const timezoneId of ['Pacific/Honolulu', 'Pacific/Kiritimati'])
  test.describe(`Calendar file date-only semantics in ${timezoneId}`, () => {
    test.use({ timezoneId });
    test('historical official dates do not shift at local midnight or turn month references into deadlines', async ({
      page,
    }) => {
      await page.clock.setFixedTime(new Date('2028-03-01T09:59:00Z'));
      await page.goto('/calendar?lang=en&year=2026&month=7');
      const download = page.waitForEvent('download');
      await page
        .getByRole('button', { name: 'Download this month’s dates (.ics)', exact: true })
        .click();
      const text = await bytes(await download);
      expect(text).toContain('DTSTART;VALUE=DATE:20260630\r\nDTEND;VALUE=DATE:20260801');
      expect(text).not.toContain('DTSTART;VALUE=DATE:2028');
      await page.getByLabel('Month', { exact: true }).selectOption('4');
      const reference = page.getByRole('article').filter({ hasText: '2026 PDF reference' }).first();
      await expect(reference).toHaveCount(0);
    });
  });
