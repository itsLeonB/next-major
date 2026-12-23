import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Capture only the unchanged legacy build, before porting the private Calendar.
const html = await readFile('tests/reference/legacy/index.html');
const output = '/tmp/next-major-spec-1/issue-11-reference';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 4391, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
try {
  for (const width of [390, 1440]) for (const language of ['id', 'en']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(language => {
      localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language }, lastView: 'calendar', plans: {
        mext: { checks: {}, targetDate: '2026-07-15' }, daad: { checks: {}, archived: true, targetDate: '2026-07-16' }, chevening: { checks: {}, stage: 'submitted', submittedAt: '2026-06-01', targetDate: '2026-07-17' },
      }, tasks: [
        { id: 'task-language', title: 'Book my IELTS test', dueDate: '2026-07-15', planId: 'mext', notes: 'Confirm language requirements.', completed: false },
        { id: 'task-done', title: 'Completed task hidden', dueDate: '2026-07-15', completed: true },
      ], events: [
        { id: 'event-fair', title: 'Education fair', date: '2026-07-14', endDate: '2026-07-16', allDay: true, location: 'Hall & online', notes: 'Bring a CV.', url: 'https://example.org/fair', planId: 'mext' },
        { id: 'event-alone', title: 'Study session', date: '2026-07-20', allDay: true, notes: 'Review notes.' },
      ] }));
    }, language);
    await page.goto('http://localhost:4391/#calendar');
    await page.evaluate(() => document.fonts.ready);
    const prefix = `${width}-${language}`;
    const section = page.locator('.calendar-personal-section');
    await section.screenshot({ path: `${output}/${prefix}-personal.png`, animations: 'disabled' });
    const first = section.getByRole('article').first();
    await first.scrollIntoViewIfNeeded();
    await first.evaluate(element => { const y = element.getBoundingClientRect().y; (element as HTMLElement).style.position = 'relative'; (element as HTMLElement).style.top = `${Math.floor(y)-y}px`; });
    const cardBox = await first.boundingBox(), provenanceBox = await first.locator('.calendar-provenance').boundingBox();
    await page.screenshot({ path: `${output}/${prefix}-content.png`, animations: 'disabled', style: '.topbar{visibility:hidden}', clip: { x: cardBox!.x, y: cardBox!.y, width: cardBox!.width, height: provenanceBox!.y + provenanceBox!.height - cardBox!.y } });
    await page.locator('.page-header').screenshot({ path: `${output}/${prefix}-header.png`, animations: 'disabled' });
    await page.getByRole('button', { name: language === 'en' ? 'Personal' : 'Pribadi', exact: true }).click();
    await page.locator('.calendar-surface').screenshot({ path: `${output}/${prefix}-grid.png`, animations: 'disabled' });
    await page.getByRole('button', { name: 'Education fair', exact: true }).click();
    await page.getByRole('dialog').screenshot({ path: `${output}/${prefix}-edit.png`, animations: 'disabled' });
    const dialogBox = await page.getByRole('dialog').boundingBox(), noteBox = await page.getByLabel(language === 'en' ? 'Notes · optional' : 'Catatan · opsional', { exact: true }).boundingBox();
    await page.screenshot({ path: `${output}/${prefix}-edit-fields.png`, animations: 'disabled', clip: { x: dialogBox!.x, y: dialogBox!.y, width: dialogBox!.width, height: noteBox!.y - dialogBox!.y } });
    await writeFile(`${output}/${prefix}-styles.json`, JSON.stringify(await page.locator('.calendar-personal-section,.calendar-event.personal,.calendar-personal-symbol,.calendar-linked-plan,.calendar-all-day,.calendar-event-location,.personal-notice').evaluateAll(elements => elements.map(el => ({ selector: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','gap','padding','margin','font-size','font-weight','line-height','border','border-radius','background','color','box-shadow','min-height'].map(key => [key, getComputedStyle(el).getPropertyValue(key)])) }))), null, 2));
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', sha256: createHash('sha256').update(html).digest('hex'), browser: browser.version(), widths: [390,1440], languages: ['id','en'], clock: '2026-07-01T05:00:00Z', timezone: 'Asia/Jakarta', motion: 'reduce', states: ['personal','header','grid','edit','content','edit-fields'], comparisonScope: 'content excludes the #12 download action row; edit-fields excludes notes/footer and the local-time checkbox. Content hides the shared sticky topbar during capture only.' }, null, 2));
} finally { await browser.close(); await server.stop(); }
