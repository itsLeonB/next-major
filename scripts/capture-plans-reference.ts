import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

// Only the unchanged pre-port build supplies these references.
const html = await readFile('tests/reference/legacy/index.html');
const output = '/tmp/next-major-spec-1/issue-5-reference';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 4339, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
try {
  const artwork = await browser.newPage();
  await artwork.goto('http://localhost:4339/#plans');
  for (const pose of ['plan', 'celebrate']) {
    const svg = await artwork.evaluate(pose => (window as unknown as { majoSVG: (pose: string, id: string) => string }).majoSVG(pose, 'preparation-' + pose), pose);
    await writeFile(`${output}/majo-${pose}.svg`, svg);
  }
  await artwork.close();
  for (const width of [390, 1440]) for (const language of ['id', 'en']) for (const count of [0, 1, 5]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(({ language, count }) => {
      const keys = ['eligibility', 'cv', 'academic', 'statement', 'reference'];
      localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language }, lastView: 'plans', plans: { mext: { checks: Object.fromEntries(keys.map((key, i) => [key, i < count])), notes: 'Confirm language requirements.', savedAt: '2026-07-01T00:00:00Z' } }, awards: Object.fromEntries(keys.slice(0, count).map(key => ['check:mext:' + key, { points: key === 'eligibility' ? 25 : 10 }])) }));
    }, { language, count });
    await page.goto('http://localhost:4339/#plans');
    await page.getByRole('heading', { name: 'MEXT Scholarship', exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const prefix = `${width}-${language}-${count}`;
    await page.locator('.plan-card').screenshot({ path: `${output}/${prefix}-card.png`, animations: 'disabled' });
    await page.getByRole('button', { name: language === 'en' ? 'Continue' : 'Lanjutkan', exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await page.screenshot({ path: `${output}/${prefix}-dialog.png`, animations: 'disabled', fullPage: true });
    await page.locator('.checklist').screenshot({ path: `${output}/${prefix}-checks.png`, animations: 'disabled' });
    if (count === 1) {
      await writeFile(`${output}/${width}-${language}-styles.json`, JSON.stringify(await page.locator('.plan-modal-grid,.plan-modal-section,.task-row,.task-row input,.task-row strong,.task-row small,.task-row em,.plan-side,.field,.input,.progress-track,.plan-card').evaluateAll(elements => elements.map(el => ({ selector: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','padding','gap','fontSize','fontWeight','lineHeight','border','background','color','borderRadius','boxShadow','gridTemplateColumns','margin'].map(key => [key, getComputedStyle(el).getPropertyValue(key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()))])) }))), null, 2));
    }
    await page.getByRole('button', { name: language === 'en' ? 'Done for now' : 'Selesai untuk sekarang', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('dialog')?.open);
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', sha256: createHash('sha256').update(html).digest('hex'), browser: browser.version(), clock: '2026-07-01T05:00:00Z', widths: [390, 1440], counts: [0, 1, 5], languages: ['id', 'en'], motion: 'reduce', note: 'Confirm language requirements.', artwork: { source: 'legacy window.majoSVG', poses: ['plan', 'celebrate'] } }, null, 2));
} finally { await browser.close(); await server.stop(); }
