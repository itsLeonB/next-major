import { expect, type Download } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import { readFile } from 'node:fs/promises';

async function bytes(download: Download) {
  expect(await download.failure()).toBeNull();
  return readFile((await download.path())!,'utf8');
}
for (const lang of ['id','en'] as const) for (const width of [390,1440]) test(`public Calendar downloads actual legacy bytes and local dates without private data: ${width}-${lang}`, async ({ page }) => {
  await page.setViewportSize({ width,height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
  await page.goto(`/calendar?lang=${lang}&year=2026&month=7`);
  const monthButton = page.getByRole('button',{ name: lang === 'en' ? 'Download this month’s dates (.ics)' : 'Unduh jadwal bulan ini (.ics)',exact: true });
  await expect(monthButton).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  for (const [selector,name] of [['.calendar-export-row','calendar-controls'],['.calendar-footnote','footnote']]) {
    const element = page.locator(selector);
    await element.evaluate(element => element.scrollIntoView({ block: 'center',behavior: 'instant' }));
    await element.evaluate(element => { const y = element.getBoundingClientRect().y; (element as HTMLElement).style.position = 'relative'; (element as HTMLElement).style.top = `${Math.floor(y)-y}px`; });
    await expect(element).toHaveScreenshot(['downloads',`${width}-${lang}-${name}.png`]);
  }
  const downloads: Download[] = []; page.on('download',download => downloads.push(download));
  let pending = page.waitForEvent('download'); await monthButton.click(); let file = await pending;
  expect(file.suggestedFilename()).toBe(`NextMajor_${lang === 'en' ? 'Calendar' : 'Kalender'}_2026-07.ics`);
  const content = await bytes(file);
  expect(content).toBe(await readFile(`tests/reference/downloads/public-${lang}-month.ics`,'utf8'));
  expect(content).not.toMatch(/Personal target|Target pribadi|Personal task|Tugas pribadi|Personal event|Acara pribadi|UID:.*reference/);
  expect(content).toContain('DTSTART;VALUE=DATE:20260630\r\nDTEND;VALUE=DATE:20260801');
  const feedback = page.getByRole('status').filter({ hasText: lang === 'en' ? 'The calendar file is ready to import into your calendar app.' : 'File kalender siap diimpor ke aplikasi kalendermu.' });
  await expect(feedback).toBeVisible();
  expect((await feedback.boundingBox())!.width).toBeGreaterThan(100);
  expect((await feedback.boundingBox())!.height).toBeGreaterThan(40);
  expect(await feedback.evaluate(element => getComputedStyle(element).animationName)).toBe('none');
  if (width === 1440) {
    // Isolate transparent rounded corners from unrelated page content, as in the legacy capture.
    await feedback.locator('..').evaluate(element => { (element as HTMLElement).style.background = '#f0f2f2'; });
    await expect(feedback).toHaveScreenshot(['downloads',`${width}-${lang}-feedback.png`]);
  }
  pending = page.waitForEvent('download'); await page.getByRole('article').first().getByRole('button',{ name: lang === 'en' ? 'Download .ics' : 'Unduh .ics',exact: true }).click(); file = await pending;
  expect(await bytes(file)).toBe(await readFile(`tests/reference/downloads/public-${lang}-one.ics`,'utf8'));
  expect(file.suggestedFilename()).toBe(`NextMajor_${lang === 'en' ? 'Calendar' : 'Kalender'}_2026-07.ics`);
  await page.getByLabel(lang === 'en' ? 'Year' : 'Tahun',{ exact: true }).selectOption('2027');
  await expect(monthButton).toBeDisabled();
  expect(downloads).toHaveLength(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
for (const [motion,reducedMotion] of [['on','no-preference'],['off','no-preference'],['on','reduce']] as const) test(`download feedback keeps legacy reveal/timer and app/OS motion: ${motion}-${reducedMotion}`,async ({ page }) => {
  await page.emulateMedia({ reducedMotion }); await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await page.goto(`/calendar?lang=en&year=2026&month=7&motion=${motion}`);
  const pending = page.waitForEvent('download'); await page.getByRole('button',{ name: 'Download this month’s dates (.ics)',exact: true }).click();
  expect(await bytes(await pending)).toContain('BEGIN:VCALENDAR');
  const status = page.getByRole('status').filter({ hasText: 'The calendar file is ready to import into your calendar app.' });
  await expect(status).toBeVisible();
  const style = await status.evaluate(element => { const style = getComputedStyle(element); return { name: style.animationName,duration: style.animationDuration,easing: style.animationTimingFunction }; });
  if (motion === 'on' && reducedMotion === 'no-preference') expect(style).toEqual({ name: 'reveal',duration: '0.22s',easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
  else expect(style.name).toBe('none');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.clock.runFor(4201);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(status).toHaveCount(0);
});
for (const timezoneId of ['Pacific/Honolulu','Pacific/Kiritimati']) test.describe(`Calendar file date-only semantics in ${timezoneId}`, () => {
  test.use({ timezoneId });
  test('historical official dates do not shift at local midnight or turn month references into deadlines',async ({ page }) => {
    await page.clock.setFixedTime(new Date('2028-03-01T09:59:00Z'));
    await page.goto('/calendar?lang=en&year=2026&month=7');
    const download = page.waitForEvent('download');
    await page.getByRole('button',{ name: 'Download this month’s dates (.ics)',exact: true }).click();
    const text = await bytes(await download);
    expect(text).toContain('DTSTART;VALUE=DATE:20260630\r\nDTEND;VALUE=DATE:20260801');
    expect(text).not.toContain('DTSTART;VALUE=DATE:2028');
    await page.getByLabel('Month',{ exact: true }).selectOption('4');
    const reference = page.getByRole('article').filter({ hasText: '2026 PDF reference' }).first();
    await expect(reference).toBeVisible(); await expect(reference.getByRole('button',{ name: 'Download .ics',exact: true })).toHaveCount(0);
  });
});
