import { chromium, expect } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Capture only the unchanged pre-port build, never the maintained application.
const html = await readFile('tests/reference/legacy/index.html');
const output = '/tmp/next-major-spec-1/issue-12-reference';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 4395, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
try {
  for (const width of [390,1440]) for (const lang of ['id','en']) {
    const page = await browser.newPage({ viewport: { width,height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(lang => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language: lang }, plans: { mext: { checks: { eligibility: true }, targetDate: '2026-07-15', notes: '日本語, notes; path\\file\nSecond line.', savedAt: '2026-07-01T00:00:00Z' } }, tasks: [{ id: 'task-one',planId: 'mext',title: 'Ask for a reference',dueDate: '2026-07-14',completed: false,notes: '' }], events: [{ id: 'event-one',title: 'Education fair',date: '2026-07-14',endDate: '2026-07-16',allDay: true,location: 'Hall & online',notes: 'Bring a CV.',url: 'https://example.org/fair' }] })),lang);
    await page.goto(`http://localhost:${server.port}/#plans`);
    await expect(page.locator('.plans-tip')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.plans-tip').screenshot({ path: `${output}/${width}-${lang}-tip.png`,animations: 'disabled' });
    await page.getByRole('button',{ name: lang === 'en' ? 'Open essay outline' : 'Buka kerangka esai',exact: true }).click();
    await page.locator('.template-box').screenshot({ path: `${output}/${width}-${lang}-template.png`,animations: 'disabled' });
    await page.screenshot({ path: `${output}/${width}-${lang}-dialog.png`,animations: 'disabled' });
    if (width === 1440) {
      const download = page.waitForEvent('download');
      await page.getByRole('button',{ name: lang === 'en' ? 'Download outline' : 'Unduh kerangka',exact: true }).click();
      const file = await download; await file.saveAs(`${output}/${file.suggestedFilename()}`);
    }
    await page.keyboard.press('Escape');
    await page.getByRole('button',{ name: lang === 'en' ? 'Continue' : 'Lanjutkan',exact: true }).click();
    await page.getByRole('button',{ name: lang === 'en' ? 'Download plan summary' : 'Unduh ringkasan rencana',exact: true }).screenshot({ path: `${output}/${width}-${lang}-summary-control.png` });
    if (width === 1440) {
      const download = page.waitForEvent('download');
      await page.getByRole('button',{ name: lang === 'en' ? 'Download plan summary' : 'Unduh ringkasan rencana',exact: true }).click();
      const file = await download; await file.saveAs(`${output}/${file.suggestedFilename()}`);
    }
    await page.keyboard.press('Escape');
    await page.goto(`http://localhost:${server.port}/#calendar`);
    for (const [selector,name] of [['.calendar-export-row','calendar-controls'],['.calendar-footnote','footnote']]) {
      const element = page.locator(selector);
      await element.evaluate(element => element.scrollIntoView({ block: 'center',behavior: 'instant' }));
      await element.evaluate(element => { const y = element.getBoundingClientRect().y; (element as HTMLElement).style.position = 'relative'; (element as HTMLElement).style.top = `${Math.floor(y)-y}px`; });
      await element.screenshot({ path: `${output}/${width}-${lang}-${name}.png`,animations: 'disabled' });
    }
    await page.locator('.calendar-personal-section .calendar-event-actions').first().screenshot({ path: `${output}/${width}-${lang}-personal-actions.png` });
    await writeFile(`${output}/${width}-${lang}-styles.json`,JSON.stringify(await page.locator('.template-box,.plans-tip,.calendar-export-row,.calendar-footnote').evaluateAll(elements => elements.map(element => ({ class: element.className,style: Object.fromEntries(['padding','margin','gap','fontSize','fontWeight','lineHeight','border','background','color','borderRadius'].map(key => [key,Reflect.get(getComputedStyle(element),key)])) }))),null,2));
    if (width === 1440) {
      const publicPage = await browser.newPage({ reducedMotion: 'reduce',timezoneId: 'Asia/Jakarta' });
      await publicPage.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
      await publicPage.addInitScript(lang => localStorage.setItem('nextmajor_journey_v7',JSON.stringify({ version: 9,settings: { language: lang } })),lang);
      await publicPage.goto(`http://localhost:${server.port}/#calendar`);
      await expect(publicPage.locator('.calendar-event.official').first()).toBeVisible();
      let download = publicPage.waitForEvent('download');
      await publicPage.locator('[data-action="cal-export"]').click();
      await (await download).saveAs(`${output}/public-${lang}-month.ics`);
      await publicPage.locator('.toast-container').evaluate(element => { (element as HTMLElement).style.background = '#f0f2f2'; });
      await publicPage.locator('.toast').screenshot({ path: `${output}/1440-${lang}-feedback.png`,animations: 'disabled' });
      download = publicPage.waitForEvent('download');
      await publicPage.locator('.calendar-event.official [data-action="cal-export-one"]').first().click();
      await (await download).saveAs(`${output}/public-${lang}-one.ics`);
      await publicPage.close();
    }
    await page.close();
  }
  await writeFile(`${output}/manifest.json`,JSON.stringify({ source: 'tests/reference/legacy/index.html',sha256: createHash('sha256').update(html).digest('hex'),sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40',browser: browser.version(),widths: [390,1440],languages: ['id','en'],clock: '2026-07-01T05:00:00Z',motion: 'reduce' },null,2));
} finally { await browser.close(); await server.stop(); }
