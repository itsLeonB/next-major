import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Missing regions come only from the immutable pre-port HTML, never the current app.
const source = 'tests/reference/legacy/index.html';
const html = await readFile(source);
const sha256 = createHash('sha256').update(html).digest('hex');
if (sha256 !== 'c2e12ba68dc45a2b2ac76270b1392850955cbbe287344a4401cd429db874325f') throw new Error('Unexpected legacy source');
const output = 'tests/reference/retained';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 0, fetch: () => new Response(html, { headers: { 'content-type': 'text/html' } }) });
const browser = await chromium.launch();
const clock = '2026-07-01T05:00:00Z';
const files: Record<string, string> = {};
const states = {
  guest: { version: 9, profile: {}, plans: {}, awards: {} },
  planned: { version: 9, profile: { name: 'Maya', degree: 'S2', field: 'Teknologi & data', countries: ['japan','canada'] }, plans: { mext: { checks: { eligibility: true, cv: false, academic: false, statement: false, reference: false }, notes: '', targetDate: '2026-07-15', savedAt: '2026-07-01T00:00:00Z' } }, awards: { profile: { points: 30 }, 'check:mext:eligibility': { points: 25 }, 'target:mext': { points: 15 } } },
};
try {
  for (const width of [390,1440]) for (const language of ['id','en']) for (const state of ['guest','planned'] as const) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date(clock));
    await page.addInitScript(({ language, data }) => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ ...data, settings: { language }, lastView: 'home' })), { language, data: states[state] });
    await page.goto(server.url + '#home'); await page.evaluate(() => document.fonts.ready);
    const prefix = `${width}-${language}-${state}`;
    const shot = async (region: string, selector: string) => {
      const file = `${prefix}-${region}.png`;
      await page.locator(selector).screenshot({ path: `${output}/${file}`, animations: 'disabled' });
      files[file] = createHash('sha256').update(await readFile(`${output}/${file}`)).digest('hex');
    };
    if (state === 'planned') { await shot('home', 'main'); await shot('agenda', '.agenda-section'); }
    await page.setViewportSize({ width, height: 2400 });
    await page.getByRole('button', { name: language === 'en' ? 'View achievements' : 'Lihat pencapaian', exact: true }).click();
    await shot('passport', '.modal-content');
    if (state === 'planned') {
      await page.keyboard.press('Escape');
      await page.setViewportSize({ width, height: 900 });
      await page.goto(server.url + '#plans');
      await page.getByRole('heading', { name: 'MEXT Scholarship', exact: true }).waitFor();
      await shot('plans', 'main'); await shot('header', '.page-header'); await shot('footer', '.bottom-note');
    }
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source, sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', sha256, browser: browser.version(), clock, timezone: 'Asia/Jakarta', passportViewportHeight: 2400, locale: 'en-GB', motion: 'reduce', widths: [390,1440], languages: ['id','en'], states, files }, null, 2) + '\n');
} finally { await browser.close(); await server.stop(); }
