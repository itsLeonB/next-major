import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const output = process.argv[2] || '/tmp/next-major-spec-1/issue-10-reference';
const artifact = await readFile('tests/reference/legacy/index.html');
const server = Bun.serve({ port: 0, fetch: () => new Response(artifact, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
await mkdir(output, { recursive: true });
try {
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
    for (const language of ['id', 'en']) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1 });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.addInitScript(language => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 7, settings: { language }, lastView: 'calendar' })), language);
      const capture = async (state: string) => {
        await page.clock.fastForward(4500);
        await page.evaluate(async () => { window.scrollTo({ top: 0, behavior: 'instant' }); (document.activeElement as HTMLElement | null)?.blur(); await document.fonts.ready; await Promise.all(Array.from(document.images).map(img => img.decode().catch(() => {}))); });
        await page.screenshot({ path: `${output}/${size}-${language}-${state}.png`, fullPage: true, animations: 'disabled' });
        await page.mouse.move(0, 0);
        for (const [name, selector] of Object.entries({ search: '.calendar-search-line', month: '.calendar-month-bar', jump: '.calendar-jump-row', grid: '.calendar-grid', legend: '.calendar-legend' })) {
          const region = page.locator(selector);
          if (await region.isVisible()) {
            // Isolated grid pixels use an integer origin; full-page captures retain the original layout.
            if (name === 'grid') await region.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
            if (name === 'grid') await region.evaluate(element => { const y = element.getBoundingClientRect().y, style = (element as HTMLElement).style; style.position = 'relative'; style.top = `${Math.floor(y) - y}px`; });
            await region.screenshot({ path: `${output}/${size}-${language}-${state}-${name}.png`, animations: 'disabled' });
            if (name === 'grid') await region.evaluate(element => { const style = (element as HTMLElement).style; style.removeProperty('position'); style.removeProperty('top'); });
          }
        }
        const first = page.locator('.calendar-event').first();
        if (await first.count()) {
          // The upper card contains public source content only; save/download controls belong to other issues.
          await first.scrollIntoViewIfNeeded();
          const card = (await first.boundingBox())!, actions = (await first.locator('.calendar-event-actions').boundingBox())!;
          await page.screenshot({ path: `${output}/${size}-${language}-${state}-record.png`, animations: 'disabled', clip: { x: card.x, y: card.y, width: card.width, height: actions.y - card.y - 16 } });
        }
        const styles = await page.evaluate(() => Object.fromEntries(['.page-header', '.page-header h1', '.page-header p', '.page-header-bottom', '.page-header-context', '.page-header-art', '.page-majo', '.majo-holder', '.calendar-controls', '.calendar-search-line', '.calendar-search-box', '.calendar-filter-panel', '.calendar-kind-filters', '.calendar-surface', '.calendar-month-bar', '.calendar-jump-row', '.calendar-grid', '.calendar-weekdays', '.calendar-day', '.calendar-legend', '.calendar-selected-day', '.calendar-agenda', '.section-heading', '.calendar-event-grid', '.calendar-event', '.calendar-event-head', '.calendar-event h3', '.calendar-event-title', '.calendar-date', '.calendar-event-note', '.calendar-provenance', '.calendar-source', '.calendar-empty', '.calendar-jump-fields label', '#calendarMonth', '#calendarYear', '#calendarSearch', '.calendar-event-head .tag'].map(selector => {
          const element = document.querySelector(selector); if (!element) return [selector, null];
          const s = getComputedStyle(element), b = element.getBoundingClientRect();
          return [selector, { bounds: { x: b.x, y: b.y + scrollY, width: b.width, height: b.height }, ...Object.fromEntries(['display','padding','margin','gap','color','backgroundColor','backgroundImage','border','borderRadius','boxShadow','fontSize','fontWeight','lineHeight','letterSpacing','gridTemplateColumns','width','height','minHeight','alignItems','justifyContent','backdropFilter'].map(key => [key, s[key as keyof CSSStyleDeclaration]])) }];
        })));
        await writeFile(`${output}/${size}-${language}-${state}.json`, JSON.stringify(styles, null, 2));
      };
      await page.goto(`http://localhost:${server.port}/#calendar`);
      await expect(page.locator('#calendarMonth')).toHaveValue('7');
      await capture('initial');
      await page.locator('#calendarFilterButton').click(); await capture('filters');
      await page.locator('#calendarCountry').selectOption('indonesia');
      await page.locator('#calendarFilterPanel button[type=submit]').click(); await capture('filtered');
      await page.locator('[data-action=cal-reset]').first().click();
      await page.locator('#calendarMonth').selectOption('4'); await capture('reference');
      await page.locator('[data-action=cal-day][data-date="2026-04-07"]').click(); await capture('selected');
      await page.locator('#calendarYear').selectOption('2027'); await capture('empty');
      await page.clock.setSystemTime(new Date('2026-12-03T05:00:00Z'));
      await page.locator('#calendarYear').selectOption('2026');
      await page.locator('#calendarMonth').selectOption('7'); await capture('expired');
      await page.close();
    }
  }
  const motionPage = await browser.newPage({ viewport: { width: 1440, height: 1800 }, reducedMotion: 'no-preference' });
  await motionPage.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
  await motionPage.addInitScript(() => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 7, settings: { language: 'en' }, lastView: 'calendar' })));
  await motionPage.goto(`http://localhost:${server.port}/#calendar`);
  await expect(motionPage.locator('.calendar-event').first()).toBeVisible();
  const motion = async (selector: string) => motionPage.locator(selector).first().evaluate(element => {
    const style = getComputedStyle(element);
    return { duration: style.animationDuration, easing: style.animationTimingFunction, iterations: style.animationIterationCount, animations: element.getAnimations().map(animation => { animation.pause(); const effect = animation.effect as KeyframeEffect; return { timing: effect.getTiming(), frames: effect.getKeyframes() }; }) };
  });
  const mascotMotion = await motion('[data-motion-style=calendar]');
  await motionPage.locator('#calendarFilterButton').click();
  const filterMotion = await motion('#calendarFilterPanel'), listMotion = await motion('.calendar-event');
  await motionPage.locator('#calendarSearch').fill('no-such-calendar-record');
  await motionPage.clock.fastForward(220);
  await expect(motionPage.locator('.calendar-event')).toHaveCount(0);
  const emptyMotion = await motion('.calendar-empty');
  await motionPage.locator('#calendarSearch').fill('');
  await motionPage.clock.fastForward(220);
  await expect(motionPage.locator('.calendar-event').first()).toBeVisible();
  await writeFile(`${output}/motion.json`, JSON.stringify({ mascot: mascotMotion, filter: filterMotion, list: listMotion, empty: emptyMotion, entry: await motion('.calendar-event') }, null, 2));
  await motionPage.close();
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sha256: createHash('sha256').update(artifact).digest('hex'), browser: browser.version(), clock: '2026-07-01T05:00:00Z', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, reducedMotion: 'reduce', states: ['initial','filters','filtered','reference','selected','empty','expired'], stateClocks: { expired: '2026-12-03T05:00:00Z' }, gridRasterOrigin: 'centered in the viewport and integer-aligned; no size, color, content or tolerance changes', regions: 'Actual unmodified pre-port full pages plus public search/month/jump/grid/legend and record upper content. Private events, targets, saved filter and downloads remain outside issue 10.' }, null, 2) + '\n');
} finally { await browser.close(); await server.stop(); }
