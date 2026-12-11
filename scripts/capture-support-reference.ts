import { chromium } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const output = process.env.SUPPORT_REFERENCE_OUTPUT || '/tmp/next-major-spec-1/issue-14-reference';
await mkdir(output, { recursive: true });
const html = await readFile('dist/index.html');
const fixture = process.env.SUPPORT_REFERENCE_CONFIG ? await readFile(process.env.SUPPORT_REFERENCE_CONFIG, 'utf8') : null;
const servedHTML = fixture ? html.toString().replace(/const SUPPORT_CONFIG = .*?;(?=<\/script>)/, 'const SUPPORT_CONFIG = ' + JSON.stringify(JSON.parse(fixture)) + ';') : html;
if (fixture && servedHTML === html.toString()) throw new Error('Legacy Support configuration declaration not found');
const server = Bun.serve({ port: 4348, fetch: () => new Response(servedHTML, { headers: { 'Content-Type': 'text/html' } }) });
const browser = await chromium.launch();
const selectors = '.coffee-layout,.coffee-counter,.coffee-banner,.coffee-intro,.coffee-intro h1,.coffee-description,.coffee-note,.coffee-note strong,.coffee-note p,.coffee-scene,.coffee-majo,.coffee-choices,.coffee-choices h2,.coffee-options,.support-tier,.support-tier strong,.support-tier small,.field,.field label,.field small,.currency-input,.currency-input>span,.currency-input input,.coffee-ticket,.coffee-ticket-head,.coffee-ticket-head h2,.demo-stamp,.support-total,.support-total strong,.qr-preview,.qris-demo-image,.qr-preview p,.qr-preview button,.coffee-fineprint,.support-work,.support-impact,.support-impact h2,.support-impact ul,.support-impact li,.support-impact h3,.support-impact p,.support-impact-icon';
try {
  for (const width of [390,1440]) for (const language of ['id','en']) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', locale: 'en-GB', timezoneId: 'Asia/Jakarta' });
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.addInitScript(language => localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 9, settings: { language }, lastView: 'support' })), language);
    await page.goto('http://localhost:4348/#support');
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(image => image.decode().catch(() => {}))); });
    const prefix = `${width}-${language}`;
    await page.screenshot({ path: `${output}/${prefix}-unchanged.png`, fullPage: true, animations: 'disabled' });
    await writeFile(`${output}/${prefix}-styles.json`, JSON.stringify(await page.locator(selectors).evaluateAll(elements => elements.map(el => ({ tag: el.tagName, className: el.className, text: el.textContent, rect: el.getBoundingClientRect().toJSON(), style: Object.fromEntries(['display','padding','margin','gap','font-family','font-size','font-weight','line-height','letter-spacing','border','background','color','border-radius','box-shadow','grid-template-columns','align-items','justify-content','height','width','backdrop-filter'].map(key => [key,getComputedStyle(el).getPropertyValue(key)])) }))), null, 2));
    if (fixture) {
      await page.locator('.coffee-layout').screenshot({ path: `${output}/${prefix}-configured.png`, animations: 'disabled', style: '.sidebar,.topbar { visibility:hidden!important; }' });
      await page.close();
      continue;
    }
    const contracts: Record<string, unknown> = {};
    await page.locator('.support-impact').screenshot({ path: `${output}/${prefix}-impact.png`, animations: 'disabled' });
    for (const amount of [25000,15000,50000]) {
      await page.locator(`[data-action="support-amount"][data-amount="${amount}"]`).click();
      await page.locator('#supportMajo').evaluate((el: HTMLImageElement) => el.decode());
      contracts[amount] = await page.evaluate(() => ({ title: document.querySelector('#supportSceneTitle')!.textContent, caption: document.querySelector('#supportSceneCaption')!.textContent, alt: document.querySelector('#supportMajo')!.getAttribute('alt'), amount: document.querySelector('#supportAmountLabel')!.textContent }));
      await page.mouse.move(0,0);
      await page.locator('.coffee-layout').screenshot({ path: `${output}/${prefix}-${amount}.png`, animations: 'disabled', style: '.sidebar,.topbar { visibility:hidden!important; }' });
    }
    await writeFile(`${output}/${language}-contracts.json`, JSON.stringify(contracts,null,2));
    await page.evaluate(width => window.scrollTo(0, width === 390 ? 800 : 0), width);
    await page.getByRole('button', { name: language === 'en' ? 'About this demo QR' : 'Tentang QR demo ini', exact: true }).click();
    await page.getByRole('dialog').screenshot({ path: `${output}/${prefix}-demo-dialog.png`, animations: 'disabled' });
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const motion: Record<string, unknown> = {};
    for (const [amount, scene, times] of [[25000,'coffee',[0,704,1408,2112,2624,3200]],[15000,'noodles',[0,800,1536,2240,2816,3200]],[50000,'rendang',[0,640,1280,1920,2560,3200]]] as const) {
      await page.locator(`[data-action="support-amount"][data-amount="${amount}"]`).click();
      const image = page.locator('#supportMajo');
      await image.evaluate((el: HTMLImageElement) => el.decode());
      motion[scene] = await image.evaluate(el => { const animation = el.getAnimations()[0]; animation.pause(); return { timing: animation.effect!.getTiming(), keyframes: (animation.effect as KeyframeEffect).getKeyframes(), origin: getComputedStyle(el).transformOrigin }; });
      for (const time of times) {
        await image.evaluate((el,time) => { el.getAnimations()[0].currentTime = time; }, time);
        await page.locator('.coffee-scene').screenshot({ path: `${output}/${prefix}-${scene}-${time}ms.png`, animations: 'allow', style: '.sidebar,.topbar { visibility:hidden!important; }' });
      }
    }
    await writeFile(`${output}/${prefix}-motion.json`, JSON.stringify(motion,null,2));
    if (width === 1440 && language === 'en') {
      const presses: Record<string, unknown> = {};
      for (const source of ['neither','app','device']) {
        await page.emulateMedia({ reducedMotion: source === 'device' ? 'reduce' : 'no-preference' });
        await page.goto('http://localhost:4348/#settings');
        await page.locator('#reduceMotion').setChecked(source === 'app');
        await page.goto('http://localhost:4348/#support');
        const button = page.locator('[data-action="support-amount"][data-amount="25000"]');
        await button.click(); await button.hover(); await page.mouse.down();
        presses[source] = await button.evaluate(el => {
          el.getAnimations().forEach(animation => animation.finish());
          const style = getComputedStyle(el);
          return { transform: style.transform, background: style.backgroundColor, color: style.color, duration: style.transitionDuration.split(',')[0], easing: style.transitionTimingFunction.match(/cubic-bezier\([^)]+\)|[^,]+/)?.[0], properties: style.transitionProperty };
        });
        await page.mouse.up();
      }
      await writeFile(`${output}/presses.json`, JSON.stringify(presses,null,2));
    }
    await page.close();
  }
  const files = ['dist/index.html','assets/mascot.js','assets/mascot.css','assets/qris-demo.svg','assets/support.json','assets/majo-v14/coffee.webp','assets/majo-v14/noodles.webp','assets/majo-v14/rendang.webp','src/personal-ui.js','src/refinements-v19.css','src/support-v15.css','src/theme-v14.css','scripts/capture-support-reference.ts','e2e/support-capture.css'];
  await writeFile(`${output}/manifest.json`, JSON.stringify({ configuredFixture: fixture ? { sha256: createHash('sha256').update(fixture).digest('hex'), recipientName: JSON.parse(fixture).recipientName, providerName: JSON.parse(fixture).providerName } : null, servedSha256: createHash('sha256').update(servedHTML).digest('hex'), sourceCommit: Bun.spawnSync(['git','log','-1','--format=%H','--','dist/index.html']).stdout.toString().trim(), hashes: Object.fromEntries(await Promise.all(files.map(async path => [path,createHash('sha256').update(await readFile(path)).digest('hex')]))), browser:browser.version(), widths:[390,1440], languages:['id','en'], clock:'2026-07-01T05:00:00Z', timezone:'Asia/Jakarta', sharing:'Captured unchanged; only the sharing region is excluded from maintained comparisons.', regionHarness:'Fixed shell overlays are hidden in meal and motion region captures only. Dialog entry scroll: 800px at 390, 0px at 1440. Support content and source sharing remain unchanged.' },null,2));
} finally { await browser.close(); await server.stop(); }
