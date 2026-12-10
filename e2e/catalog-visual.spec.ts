import { test, expect, type Locator } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';

let referenceServer: Server;
let referenceURL: string;
test.beforeAll(async () => {
  // Serve the unchanged pre-port artifact, not a capture from the new app.
  const reference = readFileSync('dist/index.html');
  referenceServer = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(reference);
  });
  await new Promise<void>(resolve => referenceServer.listen(0, '127.0.0.1', resolve));
  referenceURL = `http://127.0.0.1:${(referenceServer.address() as AddressInfo).port}/#explore`;
});
test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => referenceServer.close(error => error ? reject(error) : resolve()));
});

async function artwork(locator: Locator) {
  return locator.evaluate(element => {
    const style = getComputedStyle(element);
    return { opacity: style.opacity, mask: style.maskImage.replace('to right', '90deg').replace('to bottom', '180deg').replace(/^linear-gradient\((?=rgb)/, 'linear-gradient(180deg, '), position: style.objectPosition, fit: style.objectFit };
  });
}

async function geometry(locator: Locator) {
  return locator.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const parent = element.parentElement!.getBoundingClientRect();
    return { x: rect.x - parent.x, y: rect.y - parent.y, width: rect.width, height: rect.height };
  });
}

for (const [size, viewport] of Object.entries({ desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 }, 'mobile-wide': { width: 500, height: 844 } })) {
  for (const lang of ['id', 'en']) {
    test(`pre-port header/search/type parity: ${size}-${lang}`, async ({ page, context }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const reference = await context.newPage();
      await reference.setViewportSize(viewport);
      await reference.emulateMedia({ reducedMotion: 'reduce' });
      await reference.addInitScript(language => {
        localStorage.setItem('nextmajor_journey_v7', JSON.stringify({ version: 7, settings: { language, reducedMotion: false }, lastView: 'explore' }));
      }, lang);
      for (const [target, url] of [[reference, referenceURL], [page, '/explore?lang=' + lang]] as const) {
        await target.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        await target.goto(url);
        await expect(target.getByRole('heading', { name: 'MEXT Scholarship', exact: true })).toBeVisible();
        await target.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(Array.from(document.images).filter(image => image.getBoundingClientRect().top < innerHeight).map(image => image.decode()));
        });
      }

      const expectedArtwork = await artwork(reference.locator('.header-landscape'));
      const actualArtwork = await artwork(page.locator('img[src="/assets/journey-hero-v14.webp"]'));
      expect.soft(actualArtwork, 'Header landscape appearance').toEqual(expectedArtwork);

      // Compare local geometry, not page Y: the one-Opportunity count changes header wrapping.
      const groupName = lang === 'en' ? 'Opportunity type' : 'Jenis peluang';
      const currentGroup = page.getByRole('group', { name: groupName });
      const referenceGroup = reference.getByRole('group', { name: groupName });
      const searchName = lang === 'en' ? 'Search opportunities' : 'Cari peluang';
      const filterName = lang === 'en' ? 'Filters' : 'Filter';
      const currentSearch = page.getByRole('searchbox', { name: searchName });
      const referenceSearch = reference.getByRole('searchbox', { name: searchName });
      const searchRegion = lang === 'en' ? 'Search and filters' : 'Pencarian dan filter';
      const currentToolbar = await page.getByRole('region', { name: searchRegion }).boundingBox();
      const referenceToolbar = await reference.locator('.catalog-search-row').boundingBox();
      expect.soft(currentToolbar!.width, 'Search row width').toEqual(referenceToolbar!.width);
      for (const [current, legacy] of [
        [currentSearch, referenceSearch],
        [page.getByRole('button', { name: filterName, exact: true }), reference.getByRole('button', { name: filterName, exact: true })],
      ]) {
        expect.soft((await geometry(current!)).height, 'Search control height').toEqual((await geometry(legacy!)).height);
      }
      const pairs = [0, 1, 2].map(index => [currentGroup.getByRole('button').nth(index), referenceGroup.getByRole('button').nth(index)]);
      const measurements = [];
      for (const [current, legacy] of pairs) {
        const actual = await geometry(current!);
        const expected = await geometry(legacy!);
        measurements.push({ control: await current!.textContent(), actual, expected });
        for (const property of ['x', 'y', 'width', 'height'] as const) {
          expect.soft(Math.abs(actual[property] - expected[property]), `${await current!.getAttribute('aria-label') || await current!.textContent() || searchName}: ${property}`).toBeLessThan(0.05);
        }
      }
      await testInfo.attach('reference-measurements', { body: JSON.stringify({ expectedArtwork, actualArtwork, measurements }, null, 2), contentType: 'application/json' });
      for (const [name, target] of [['reference', reference], ['current', page]] as const) {
        await testInfo.attach(name + '-page', { body: await target.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
      }
      await reference.close();
    });
  }
}
