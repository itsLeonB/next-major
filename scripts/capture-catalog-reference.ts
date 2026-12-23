import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { installBrowserGuards } from '../tests/fixtures/clerk-mock/network';

const output = process.argv[2] || '/tmp/next-major-spec-1/issue-3-reference';
const artifact = await readFile('tests/reference/legacy/index.html');
const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response(artifact, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
let denied = 0;
await mkdir(output, { recursive: true });
try {
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
    for (const language of ['id', 'en']) {
      const page = await browser.newPage({ serviceWorkers: 'block', viewport, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1 });
      await installBrowserGuards(page.context(), server.url.origin, () => { denied++; });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.addInitScript(language => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 7, settings: { language }, lastView: 'explore' })), language);
      const capture = async (state: string) => {
        await page.clock.fastForward(4500);
        await page.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); (document.activeElement as HTMLElement | null)?.blur(); });
        await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).filter(img => img.getBoundingClientRect().top < innerHeight && img.getBoundingClientRect().bottom > 0).map(img => img.decode().catch(() => {}))); });
        await page.screenshot({ path: `${output}/${size}-${language}-${state}.png`, fullPage: true, animations: 'disabled' });
        if (state === 'empty' && size === 'desktop' && language === 'id') await writeFile(`${output}/majo-rest.svg`, await page.locator('.empty-state svg').evaluate(element => {
          const clone = element.cloneNode(true) as SVGElement;
          const head = element.querySelector('.majo-head')!;
          const style = getComputedStyle(head);
          clone.querySelector('.majo-head')!.setAttribute('style', `transform:${style.transform};transform-origin:${style.transformOrigin}`);
          return clone.outerHTML;
        }));
        const styles = await page.evaluate(() => Object.fromEntries(['.opportunity', '.opportunity-top', '.institution-logo', '.card-type', '.card-key-fact', '.card-meta', '.description', '.card-actions', '.qs-rank', '.the-rank', '.filter-panel', '.field', '.field label', '.select-control', '.filter-panel-footer', '.filter-chip', '.pagination', '.empty-state', '.empty-state svg', 'dialog', '.modal-header', '.modal-header h2', '.modal-content', '.modal-footer', '.detail-summary', '.detail-brand', '.detail-facts', '.fact small', '.fact strong', '.detail-section', '.source-link', '.info-box', '.compare-tray', '.compare-table', '.compare-table th', '.country-card', '.country-copy'].map(selector => {
          const element = document.querySelector(selector);
          if (!element) return [selector, null];
          const s = getComputedStyle(element); const b = element.getBoundingClientRect();
          return [selector, { bounds: { x: b.x, y: b.y, width: b.width, height: b.height }, ...Object.fromEntries(['display','padding','margin','gap','color','backgroundColor','backgroundImage','border','borderRadius','boxShadow','fontSize','fontWeight','lineHeight','gridTemplateColumns','gridTemplateRows','width','height','maxHeight','maxWidth','minHeight','minWidth','overflow','alignItems','justifyContent','backdropFilter'].map(key => [key, s[key as keyof CSSStyleDeclaration]])) }];
        })));
        await writeFile(`${output}/${size}-${language}-${state}.json`, JSON.stringify(styles, null, 2));
      };
      const closeDialog = async () => {
        await page.locator('#modal [data-action=close]').first().click();
        // The legacy close handler restores focus asynchronously; do not race the next fill's Delete key.
        await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
      };
      await page.goto(new URL('/#explore', server.url).href);
      await page.getByRole('heading', { name: 'MEXT Scholarship', exact: true }).waitFor();
      await capture('initial');
      await page.locator('#filterButton').click(); await capture('filters');
      await page.locator('#countryFilter').selectOption('japan');
      await page.locator('#degreeFilter').selectOption('S2');
      await page.locator('#sortFilter').selectOption('qs');
      await page.locator('#catalogFilterForm button[type=submit]').click(); await capture('filtered');
      await page.locator('[data-action=reset-filters]').first().click();
      await page.locator('#searchInput').fill('MEXT');
      await page.locator('[data-program=mext] [data-action=detail]').first().click(); await capture('scholarship-detail');
      await closeDialog();
      await page.locator('#searchInput').fill('Massachusetts Institute');
      await page.locator('#catalog [data-action=detail]').first().click(); await capture('university-detail');
      await closeDialog();
      await page.locator('#searchInput').fill('');
      await expect(page.locator('#catalog input[type=checkbox]')).toHaveCount(12);
      await page.locator('#catalog input[type=checkbox]').nth(0).check();
      await page.locator('#catalog input[type=checkbox]').nth(1).check();
      await page.locator('#compareTray [data-action=compare]').click(); await capture('comparison');
      await closeDialog();
      await page.locator('#searchInput').fill('no-such-opportunity-2026'); await expect(page.locator('.empty-state')).toBeVisible(); await capture('empty');
      await page.locator('[data-action=countries]').first().click(); await capture('destinations');
      await closeDialog();
      await page.locator('#compareTray [data-action=clear-compare]').click(); await capture('empty-clean');
      await page.locator('.empty-state svg').screenshot({ path: `${output}/${size}-${language}-empty-art.png`, animations: 'disabled' });
      await page.close();
    }
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sha256: createHash('sha256').update(artifact).digest('hex'), browser: browser.version(), clock: '2026-07-01T05:00:00Z', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, reducedMotion: 'reduce', scrollY: 0, focus: 'blurred for still captures; tested separately', settleMillisecondsPerState: 4500, states: ['initial', 'filters', 'filtered', 'scholarship-detail', 'university-detail', 'comparison', 'empty', 'destinations', 'empty-clean', 'empty-art'] }, null, 2) + '\n');
} finally { await browser.close(); await server.stop(); assert.equal(denied, 0, 'Legacy browser external attempts'); }
