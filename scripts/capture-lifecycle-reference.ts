import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const html = await readFile('tests/reference/legacy/index.html');
const output = '/tmp/next-major-spec-1/issue-7-reference';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 0, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
try {
  for (const width of [390, 1440]) for (const language of ['id', 'en']) for (const state of ['target', 'overdue', 'submitted', 'archived']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(({ language, state }) => {
      localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language }, lastView: 'plans', plans: { mext: { checks: { cv: true }, notes: 'Keep this note.', targetDate: state === 'overdue' ? '2026-06-30' : '2026-07-10', stage: state === 'submitted' ? 'submitted' : 'preparing', submittedAt: state === 'submitted' ? '2026-07-01' : '', archived: state === 'archived', savedAt: '2026-07-01T00:00:00Z' } }, awards: { 'check:mext:cv': { points: 10 }, 'target:mext': { points: 15 } } }));
    }, { language, state });
    await page.goto(`http://localhost:${server.port}/#plans`);
    await page.evaluate(() => document.fonts.ready);
    if (state === 'archived') await page.getByRole('button', { name: language === 'en' ? 'Archive' : 'Arsip', exact: true }).click();
    await page.locator('.plan-card').screenshot({ path: `${output}/${width}-${language}-${state}-card.png`, animations: 'disabled' });
    await page.locator('.filter-tabs').screenshot({ path: `${output}/${width}-${language}-${state}-filters.png`, animations: 'disabled' });
    if (state !== 'archived') {
      await page.getByRole('button', { name: state === 'submitted' ? language === 'en' ? 'View plan' : 'Lihat rencana' : language === 'en' ? 'Continue' : 'Lanjutkan', exact: true }).click();
      await page.getByRole('dialog').waitFor();
      await page.screenshot({ path: `${output}/${width}-${language}-${state}-plan.png`, fullPage: true, animations: 'disabled' });
      for (const [name, selector] of [['target', '#targetDate >> xpath=..'], ['submission-box', '.plan-submit-box'], ...(state === 'submitted' ? [['banner', '.submission-banner']] : [])]) {
        await page.locator(selector).screenshot({ path: `${output}/${width}-${language}-${state}-${name}.png`, animations: 'disabled' });
      }
      if (state === 'target') {
        await page.getByRole('button', { name: language === 'en' ? 'Record submission' : 'Catat pengiriman', exact: true }).click();
        await page.screenshot({ path: `${output}/${width}-${language}-submission-dialog.png`, animations: 'disabled', fullPage: true });
        await page.locator('.modal-content').screenshot({ path: `${output}/${width}-${language}-submission-content.png`, animations: 'disabled' });
        await page.getByRole('button', { name: language === 'en' ? 'Back to plan' : 'Kembali ke rencana', exact: true }).click();
        await page.getByRole('dialog').getByRole('button', { name: language === 'en' ? 'Archive' : 'Arsipkan', exact: true }).click();
        await page.screenshot({ path: `${output}/${width}-${language}-archive-dialog.png`, animations: 'disabled', fullPage: true });
        await page.locator('.modal-content').screenshot({ path: `${output}/${width}-${language}-archive-content.png`, animations: 'disabled' });
      }
    }
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sha256: createHash('sha256').update(html).digest('hex'), sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', browser: browser.version(), clock: '2026-07-01T05:00:00Z', widths: [390, 1440], languages: ['id', 'en'], states: ['target', 'overdue', 'submitted', 'archived'], motion: 'reduce', purpose: 'Actual unchanged legacy states, never current-app baselines' }, null, 2));
} finally { await browser.close(); await server.stop(); }
