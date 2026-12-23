import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// The unchanged legacy build is the only visual reference.
const html = await readFile('tests/reference/legacy/index.html');
const output = '/tmp/next-major-spec-1/issue-9-reference';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 4344, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
try {
  for (const width of [390, 1440]) for (const language of ['id', 'en']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(language => {
      localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language }, lastView: 'plans', plans: { mext: { checks: {}, savedAt: '2026-07-01T00:00:00Z' } }, tasks: [
        { id: 'task-language', title: 'Book my IELTS test', dueDate: '2026-07-15', planId: 'mext', notes: 'Confirm language requirements.', completed: false },
        { id: 'task-reference', title: 'Ask for a reference', dueDate: '', planId: '', notes: '', completed: false },
        { id: 'task-done', title: 'Research living costs', dueDate: '2026-06-01', planId: '', notes: '', completed: true },
      ] }));
    }, language);
    await page.goto('http://localhost:4344/#plans');
    await page.evaluate(() => document.fonts.ready);
    const prefix = `${width}-${language}`;
    const section = page.locator('#personalTasks');
    await section.screenshot({ path: `${output}/${prefix}-open.png`, animations: 'disabled' });
    for (const [filter, label] of [['done', language === 'en' ? 'Completed' : 'Selesai'], ['all', language === 'en' ? 'All' : 'Semua']]) {
      await section.getByRole('button', { name: label, exact: true }).click();
      await section.screenshot({ path: `${output}/${prefix}-${filter}.png`, animations: 'disabled' });
    }
    await section.getByRole('button', { name: language === 'en' ? 'Edit task: Book my IELTS test' : 'Ubah tugas: Book my IELTS test', exact: true }).click();
    await page.getByRole('dialog').screenshot({ path: `${output}/${prefix}-edit.png`, animations: 'disabled' });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: language === 'en' ? 'Continue' : 'Lanjutkan', exact: true }).click();
    await page.locator('#linkedTasks').screenshot({ path: `${output}/${prefix}-linked.png`, animations: 'disabled' });
    await writeFile(`${output}/${prefix}-styles.json`, JSON.stringify(await page.locator('.personal-tasks,.personal-task-row,.personal-task-check,.personal-task-actions,.task-filter-row').evaluateAll(elements => elements.map(el => ({ selector: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display', 'gap', 'padding', 'margin', 'font-size', 'font-weight', 'line-height', 'border', 'border-radius', 'background', 'color', 'box-shadow', 'min-height'].map(key => [key, getComputedStyle(el).getPropertyValue(key)])) }))), null, 2));
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', sha256: createHash('sha256').update(html).digest('hex'), browser: browser.version(), widths: [390, 1440], languages: ['id', 'en'], clock: '2026-07-01T05:00:00Z', timezone: 'Asia/Jakarta', motion: 'reduce', states: ['open', 'done', 'all', 'edit', 'linked'] }, null, 2));
} finally { await browser.close(); await server.stop(); }
