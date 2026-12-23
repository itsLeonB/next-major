import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const output = '/tmp/next-major-spec-1/issue-6-reference';
await mkdir(output, { recursive: true });
const html = await readFile('tests/reference/legacy/index.html');
const server = Bun.serve({ port: 4340, fetch: () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
const states = ['fresh', 'goals', 'saved', 'reviewed', 'ready', 'submitted'] as const;
try {
  const art = await browser.newPage();
  await art.goto('http://localhost:4340/#home');
  for (const pose of ['wave', 'search', 'study', 'plan', 'celebrate', 'rest']) {
    await writeFile(`${output}/majo-${pose}.svg`, await art.evaluate(pose => (window as unknown as { majoSVG: (pose: string, id: string) => string }).majoSVG(pose, 'home-' + pose), pose));
  }
  await art.close();
  for (const width of [390, 1440]) for (const language of ['id', 'en']) for (const state of states) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(({ language, state }) => {
      const keys = ['eligibility', 'cv', 'academic', 'statement', 'reference'];
      const count = state === 'reviewed' ? 1 : ['ready', 'submitted'].includes(state) ? 5 : 0;
      localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language }, lastView: 'home', profile: state === 'fresh' ? {} : { name: 'Maya', degree: 'S2', field: 'Teknologi & data', countries: ['japan', 'canada'] }, plans: ['fresh', 'goals'].includes(state) ? {} : { mext: { checks: Object.fromEntries(keys.map((key, i) => [key, i < count])), stage: state === 'submitted' ? 'submitted' : 'saved', submittedAt: state === 'submitted' ? '2026-07-01' : '', savedAt: '2026-07-01T00:00:00Z' } }, awards: state === 'fresh' ? {} : { profile: { points: 30 } } }));
    }, { language, state });
    await page.goto('http://localhost:4340/#home');
    await page.evaluate(() => document.fonts.ready);
    const prefix = `${width}-${language}-${state}`;
    await page.screenshot({ path: `${output}/${prefix}-home.png`, fullPage: true, animations: 'disabled' });
    await page.locator('.hero').screenshot({ path: `${output}/${prefix}-hero.png`, animations: 'disabled' });
    if (state === 'fresh') {
      await writeFile(`${output}/${width}-${language}-home-styles.json`, JSON.stringify(await page.locator('.journey-welcome,.hero,.hero-copy,.hero h1,.hero-description,.hero-explore,.hero-art,.majo-companion,.hero-bubble,.hero-next,.journey-header,.journey-steps,.journey-step,.home-lower,.section-heading,.country-card,.country-card img,.country-copy,.passport-card,.passport-card .text-link,.site-footer').evaluateAll(elements => elements.map(el => ({ className: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','padding','gap','font-size','font-weight','line-height','letter-spacing','border','background','color','border-radius','box-shadow','grid-template-columns','margin','backdrop-filter'].map(key => [key, getComputedStyle(el).getPropertyValue(key)])) }))), null, 2));
      await page.getByRole('button', { name: language === 'en' ? 'View achievements' : 'Lihat pencapaian', exact: true }).click();
      await page.getByRole('button', { name: language === 'en' ? 'Meet Majo’s expressions' : 'Kenali ekspresi Majo', exact: true }).click();
      await writeFile(`${output}/${width}-${language}-gallery-styles.json`, JSON.stringify(await page.locator('.pose-grid,.pose-button,.pose-button .majo-holder').evaluateAll(elements => elements.map(el => ({ className: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','padding','margin','font-size','line-height','gap','vertical-align'].map(key => [key,getComputedStyle(el).getPropertyValue(key)])) }))), null, 2));
      for (const pose of ['wave', 'search', 'study', 'plan', 'celebrate', 'rest']) await page.locator(`.pose-button[data-pose="${pose}"] .majo-holder`).screenshot({ path: `${output}/${width}-${language}-pose-${pose}.png`, animations: 'disabled' });
    }
    if (state === 'goals') {
      for (const route of ['profile', 'settings']) {
        await page.goto('http://localhost:4340/#' + route);
        await page.screenshot({ path: `${output}/${width}-${language}-${route}.png`, fullPage: true, animations: 'disabled' });
        if (route === 'settings') await page.locator('#reduceMotion').check();
        await page.locator(route === 'profile' ? '.account-field-pair' : '.account-motion-control').screenshot({ path: `${output}/${width}-${language}-${route}-controls.png`, animations: 'disabled' });
        await writeFile(`${output}/${width}-${language}-${route}-styles.json`, JSON.stringify(await page.locator('main section,main form,main label,main input,main select,main details,main summary').evaluateAll(elements => elements.map(el => ({ tag: el.tagName, className: el.className, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','padding','gap','font-size','font-weight','line-height','border','background','color','border-radius','box-shadow','grid-template-columns','margin'].map(key => [key, getComputedStyle(el).getPropertyValue(key)])) }))), null, 2));
      }
    }
    await page.close();
  }
  await writeFile(`${output}/manifest.json`, JSON.stringify({ source: 'tests/reference/legacy/index.html', sourceCommit: '4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40', sha256: createHash('sha256').update(html).digest('hex'), generator: { source: 'assets/mascot.js', sha256: createHash('sha256').update(await readFile('assets/mascot.js')).digest('hex') }, browser: browser.version(), states, widths: [390,1440], languages: ['id','en'], clock: '2026-07-01T05:00:00Z', motion: 'reduce' }, null, 2));
} finally { await browser.close(); await server.stop(); }
