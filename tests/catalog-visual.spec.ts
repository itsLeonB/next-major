import { expect, type Locator } from '@playwright/test';
import { test, registerOwnedReference } from './fixtures/clerk-mock/fixtures';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';

let referenceServer: Server;
let referenceURL: string;
test.beforeAll(async () => {
  // Serve the unchanged pre-port artifact, not a capture from the new app.
  const reference = readFileSync('tests/reference/legacy/index.html');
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

// Exercise both sides of the reference shell, artwork, and control breakpoints.
const viewports = [320, 359, 360, 361, 390, 480, 481, 500, 540, 541, 760, 761, 1000, 1001, 1120, 1121, 1440]
  .map(width => ({ width, height: width === 1440 ? 900 : 844 }));
viewports.push(...[
  { width: 390, height: 420 }, { width: 390, height: 421 },
  { width: 844, height: 390 }, { width: 844, height: 480 }, { width: 844, height: 481 },
  { width: 1440, height: 640 }, { width: 1440, height: 641 },
]);
for (const viewport of viewports) {
  const { width, height } = viewport;
  const size = `${width}x${height}`;
  for (const lang of ['id', 'en']) {
    test(`pre-port header/search/type parity: ${size}-${lang}`, async ({ page, context }, testInfo) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      registerOwnedReference(context, referenceServer);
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

      const surfaceMeasurements = [];
      for (const [name, current, legacy] of [
        ['topbar', page.locator('.topbar'), reference.locator('.topbar')],
        ['brand', page.locator('.topbar-brand'), reference.locator('.topbar-brand')],
        ['main', page.getByRole('main'), reference.getByRole('main')],
        ['sidebar', page.locator('.sidebar'), reference.locator('.sidebar')],
        ['nav-item', page.locator('.nav-list .nav-item').first(), reference.locator('.nav-list .nav-item').first()],
        ['header', page.getByRole('main').locator('section').first(), reference.locator('.page-header')],
        ['heading', page.getByRole('heading', { level: 1 }), reference.getByRole('heading', { level: 1 })],
        ['description', page.getByRole('heading', { level: 1 }).locator('..').locator('p').first(), reference.locator('.page-header-copy > p')],
        ['context', page.getByRole('heading', { level: 1 }).locator('..').locator('strong').first().locator('..').locator('..'), reference.locator('.page-header-context')],
        ['destination', page.getByRole('button', { name: lang === 'en' ? 'Destinations' : 'Negara tujuan', exact: true }), reference.locator('.page-header-actions .btn')],
        ['search-box', page.getByRole('searchbox').locator('..'), reference.locator('.search-box')],
        ['search-icon', page.getByRole('searchbox').locator('..').locator('svg'), reference.locator('.search-box > svg')],
        ['filter', page.getByRole('button', { name: lang === 'en' ? 'Filters' : 'Filter', exact: true }), reference.locator('.filter-trigger')],
        ['mascot', page.locator('img[src="/assets/majo-v12/explore.webp"]').first(), reference.locator('.page-majo')],
      ] as const) {
        const actual = await current.boundingBox();
        const expected = await legacy.boundingBox();
        const styles = async (locator: Locator) => locator.evaluate(element => {
          const s = getComputedStyle(element);
          // Compare painted colors across equivalent oklab/sRGB serialization.
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 1;
          const context = canvas.getContext('2d')!;
          const color = (value: string) => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = value;
            context.fillRect(0, 0, 1, 1);
            return Array.from(context.getImageData(0, 0, 1, 1).data);
          };
          return { ...(element.matches('.topbar') ? { position: s.position, top: s.top } : {}), fontSize: s.fontSize, weight: s.fontWeight, lineHeight: s.lineHeight, color: color(s.color), background: color(s.backgroundColor), image: s.backgroundImage, border: color(s.borderTopColor), radius: s.borderRadius, shadow: s.boxShadow.replaceAll('rgba(0, 0, 0, 0) 0px 0px 0px 0px, ', ''), padding: s.padding, columns: s.gridTemplateColumns, gap: s.gap, fit: s.objectFit };
        });
        const actualStyle = await styles(current);
        const expectedStyle = await styles(legacy);
        surfaceMeasurements.push({ name, actual, expected, actualStyle, expectedStyle });
        if (name !== 'brand' || width <= 760) {
          expect.soft(actualStyle, `${name}: rendered styles`).toEqual(expectedStyle);
          const properties = name === 'context' ? [] as const
            : name === 'description' ? ['x', 'width', 'height'] as const
            : name === 'destination' || name === 'search-box' || name === 'search-icon' || name === 'filter' ? ['width', 'height'] as const
            : name === 'main' || name === 'header' ? ['x', 'y', 'width'] as const
            : name === 'heading' || name === 'mascot' ? ['x', 'width', 'height'] as const
            : ['x', 'y', 'width', 'height'] as const;
          for (const property of properties) {
            expect.soft(Math.abs(actual![property] - expected![property]), `${name}: ${property}`).toBeLessThan(0.05);
          }
        }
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
      const controlMeasurements = [];
      for (const [current, legacy] of [
        [currentSearch, referenceSearch],
        [page.getByRole('button', { name: filterName, exact: true }), reference.getByRole('button', { name: filterName, exact: true })],
      ]) {
        const actual = await geometry(current!);
        const expected = await geometry(legacy!);
        expect.soft(actual.height, 'Search control height').toEqual(expected.height);
        controlMeasurements.push({ control: await current!.getAttribute('type') || filterName, actual, expected });
        for (const property of ['x', 'y', 'width', 'height'] as const) {
          expect.soft(Math.abs(actual[property] - expected[property]), `Search/filter control: ${property}`).toBeLessThan(0.05);
        }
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
      await testInfo.attach('reference-measurements', { body: JSON.stringify({ surfaceMeasurements, expectedArtwork, actualArtwork, currentToolbar, referenceToolbar, controlMeasurements, measurements }, null, 2), contentType: 'application/json' });
      for (const [name, target] of [['reference', reference], ['current', page]] as const) {
        await testInfo.attach(name + '-page', { body: await target.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
      }
      await reference.close();
    });
  }
}
