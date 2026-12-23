import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Capture only the unchanged static reference, never the new app.
const reference = readFileSync('tests/reference/legacy/index.html');
const server = Bun.serve({ port: 4311, fetch: () => new Response(reference, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
const output = process.argv[2] || '/tmp/nextmajor-reference';
await mkdir(output, { recursive: true });
try {
  for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } })) {
    for (const language of ['id', 'en']) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1 });
      page.setDefaultTimeout(15_000);
      console.log(`Capturing ${size}-${language}`);
      await page.clock.setFixedTime(new Date('2026-07-01T12:00:00+07:00'));
      await page.addInitScript((language) => {
        localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 7, settings: { language, reducedMotion: false }, lastView: 'explore' }));
      }, language);
      await page.goto('http://localhost:4311/#explore', { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'MEXT Scholarship', exact: true }).waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images).filter(image => image.getBoundingClientRect().top < innerHeight).map(image => image.decode().catch(() => {})));
      });
      const prefix = `${size}-${language}`;
      await page.screenshot({ path: `${output}/${prefix}-page.png`, fullPage: true, animations: 'disabled' });
      for (const [name, selector] of Object.entries({ sidebar: '.sidebar', topbar: '.topbar', card: '[data-program="mext"]' })) {
        if (name === 'card') {
          await page.locator(selector).evaluate(element => element.setAttribute('data-reference-card', ''));
          await page.addStyleTag({ content: 'body * { visibility:hidden !important } [data-reference-card], [data-reference-card] * { visibility:visible !important }' });
          await page.locator(selector).evaluate(element => {
            element.setAttribute('data-reference-card', '');
            const rect = element.getBoundingClientRect();
            const style = (element as HTMLElement).style;
            style.setProperty('position', 'fixed', 'important');
            style.setProperty('top', '100px', 'important');
            style.setProperty('left', rect.left + 'px', 'important');
            style.setProperty('width', rect.width + 'px', 'important');
            style.setProperty('transform', 'none', 'important');
          });
        }
        await page.locator(selector).screenshot({ path: `${output}/${prefix}-${name}.png`, animations: 'disabled' });
      }
      await page.reload();
      await page.getByRole('link', { name: language === 'en' ? 'My journey' : 'Perjalananku', exact: true }).first().click();
      await page.screenshot({ path: `${output}/${prefix}-home.png`, fullPage: true, animations: 'disabled' });
      await page.close();
    }
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sha256: createHash('sha256').update(reference).digest('hex'), commit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', browser: browser.version(), clock: '2026-07-01T05:00:00Z', locale: 'en-GB', timezoneId: 'Asia/Jakarta', deviceScaleFactor: 1, reducedMotion: 'reduce' }, null, 2) + '\n');
} finally {
  await browser.close();
  await server.stop();
}
