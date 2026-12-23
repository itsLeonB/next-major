import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { installBrowserGuards } from '../tests/fixtures/clerk-mock/network';
const html = await readFile('tests/reference/legacy/index.html');
const output = process.argv[2] ?? '/tmp/next-major-spec-1/issue-8-reference';
await mkdir(output, { recursive: true });
const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
let denied = 0;
try {
  for (const width of [390, 1440]) for (const lang of ['id', 'en']) {
    const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await installBrowserGuards(page.context(), server.url.origin, () => { denied++; });
    await page.addInitScript(lang => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language: lang }, lastView: 'plans' })), lang);
    await page.goto(new URL('/#plans', server.url).href);
    await page.locator('[data-action="add-plan"]').click();
    await page.locator('[data-action="personal-program"]').first().click();
    await page.getByRole('dialog').waitFor(); await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${output}/${width}-${lang}-create.png`, fullPage: true, animations: 'disabled' });
    await page.getByRole('dialog').screenshot({ path: `${output}/${width}-${lang}-create-dialog.png`, animations: 'disabled' });
    await page.locator('[name="name"]').fill('My community scholarship');
    await page.locator('[name="provider"]').fill('Community');
    await page.locator('[name="url"]').fill('https://example.org/');
    await page.locator('[name="notes"]').fill('Keep my preparation');
    await page.getByRole('button', { name: lang === 'en' ? 'Save plan' : 'Simpan rencana', exact: true }).click();
    await page.screenshot({ path: `${output}/${width}-${lang}-plan.png`, fullPage: true, animations: 'disabled' });
    await page.locator('[data-action="personal-program"]').last().click();
    await page.screenshot({ path: `${output}/${width}-${lang}-edit.png`, fullPage: true, animations: 'disabled' });
    await page.getByRole('dialog').screenshot({ path: `${output}/${width}-${lang}-edit-dialog.png`, animations: 'disabled' });
    await writeFile(`${output}/${width}-${lang}-styles.json`, JSON.stringify(await page.locator('.field,.field-grid,.input,.personal-notice').evaluateAll(elements => elements.map(el => ({ class: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','padding','gap','fontSize','border','borderRadius','marginBottom'].map(key => [key, getComputedStyle(el)[key as keyof CSSStyleDeclaration]])) }))), null, 2));
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sha256: createHash('sha256').update(html).digest('hex'), sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', browser: browser.version(), widths: [390,1440], languages: ['id','en'], motion: 'reduce' }, null, 2));
} finally { await browser.close(); await server.stop(); assert.equal(denied, 0, 'Legacy browser external attempts'); }
