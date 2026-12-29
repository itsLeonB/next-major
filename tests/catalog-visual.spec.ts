import { expect, type Locator } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

async function box(locator: Locator) {
  const bounds = await locator.boundingBox();
  expect(bounds, 'rendered layout box').not.toBeNull();
  return bounds!;
}

// Keep both sides of every former shell, artwork, control and height breakpoint.
const viewports = [
  320, 359, 360, 361, 390, 480, 481, 500, 540, 541, 760, 761, 1000, 1001, 1120, 1121, 1440,
].map((width) => ({ width, height: width === 1440 ? 900 : 844 }));
viewports.push(
  ...[
    { width: 390, height: 420 },
    { width: 390, height: 421 },
    { width: 844, height: 390 },
    { width: 844, height: 480 },
    { width: 844, height: 481 },
    { width: 1440, height: 640 },
    { width: 1440, height: 641 },
  ],
);
for (const viewport of viewports) {
  const { width, height } = viewport;
  for (const lang of ['en']) {
    test(`Catalog header/search/type layout: ${width}x${height}-${lang}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
      await page.goto('/explore?lang=' + lang);
      await expect(
        page.getByRole('heading', { name: 'ADB–Japan Scholarship Program', exact: true }),
      ).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images)
            .filter((image) => image.getBoundingClientRect().top < innerHeight)
            .map((image) => image.decode()),
        );
      });

      const mobile = width <= 760;
      const compact = width <= 540;
      const rail = mobile ? 0 : width <= 1000 ? 88 : 240;
      const space = width <= 360 ? 12 : compact ? 16 : mobile ? 20 : width <= 1000 ? 22 : 28;
      const main = page.getByRole('main');
      const mainBox = await box(main);
      expect(mainBox.x).toBe(rail);
      expect(mainBox.width).toBe(width - rail);
      await expect(main).toHaveCSS('padding-left', `${space}px`);
      await expect(main).toHaveCSS('padding-right', `${space}px`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

      const topbar = page.locator('.topbar');
      const topbarBox = await box(topbar);
      await expect(topbar).toHaveCSS('position', height <= 420 ? 'relative' : 'sticky');
      await expect(topbar).toHaveCSS('top', height <= 420 ? '0px' : mobile ? '8px' : '12px');
      await expect(topbar).toHaveCSS('border-radius', '22px');
      expect(topbarBox.y).toBe(mobile ? 8 : 12);
      expect(topbarBox.height).toBeGreaterThanOrEqual(60);
      expect(topbarBox.x + topbarBox.width).toBe(width - (mobile ? 10 : space));
      const brand = page.locator('.topbar-brand');
      if (mobile) {
        await expect(brand).toBeVisible();
        await expect(brand).toHaveCSS(
          'font-size',
          width <= 360 ? '16.5px' : compact ? '21px' : '23px',
        );
        expect((await box(brand)).x).toBe(10 + 1 + (width <= 360 ? 8 : 10));
      } else await expect(brand).toBeHidden();

      const sidebar = page.locator('.sidebar');
      const sidebarBox = await box(sidebar);
      await expect(sidebar).toHaveCSS('position', 'fixed');
      expect(sidebarBox).toEqual(
        mobile
          ? { x: 10, y: height - 82, width: width - 20, height: 72 }
          : { x: 12, y: 12, width: rail - 24, height: height - 24 },
      );
      const nav = page.locator('.nav-list');
      await expect(nav).toHaveCSS('display', mobile ? 'grid' : 'flex');
      const navItem = nav.getByRole('link').first();
      await expect(navItem).toHaveCSS('font-size', mobile ? '11px' : '15px');
      await expect(navItem).toHaveCSS('flex-direction', mobile ? 'column' : 'row');
      expect((await box(navItem)).height).toBeGreaterThanOrEqual(44);
      await expect(sidebar).toHaveCSS(
        'gap',
        mobile
          ? '28px'
          : height <= 480
            ? '8px'
            : height <= 640
              ? '14px'
              : width <= 1000
                ? '24px'
                : '28px',
      );
      await expect(page.locator('.sidebar-bottom')).toHaveCSS(
        'display',
        mobile ? 'none' : height <= 480 ? 'grid' : 'flex',
      );

      const header = main.locator('section').first();
      const headerBox = await box(header);
      expect(headerBox.x).toBe(rail + space);
      expect(headerBox.width).toBe(width - rail - 2 * space);
      expect(headerBox.y).toBe(topbarBox.y + topbarBox.height + (mobile ? 14 : 8));
      await expect(header).toHaveCSS('display', 'grid');
      await expect(header).toHaveCSS('border-radius', '22px');
      const padding = width <= 360 ? 16 : compact ? 18 : mobile ? 20 : width <= 1120 ? 22 : 28;
      await expect(header).toHaveCSS('padding-left', `${padding}px`);
      await expect(header).toHaveCSS('gap', compact ? '10px' : mobile ? '12px' : '20px');
      const heading = page.getByRole('heading', { level: 1 });
      await expect(heading).toHaveText('Explore opportunities');
      await expect(heading).toHaveCSS('font-weight', '700');
      expect(
        parseFloat(await heading.evaluate((element) => getComputedStyle(element).fontSize)),
      ).toBeCloseTo(width <= 360 ? 22 : Math.max(24, Math.min(32, width * 0.025)), 1);
      const description = header.locator('p').first();
      await expect(description).toHaveCSS('font-size', compact ? '15px' : '16px');
      expect((await box(description)).y).toBeGreaterThanOrEqual(
        (await box(heading)).y + (await box(heading)).height,
      );
      const context = header.locator('strong').first().locator('..').locator('..');
      await expect(context).toHaveCSS('flex-wrap', 'wrap');
      await expect(context).toHaveCSS('font-size', mobile ? '13px' : '14px');
      const destination = page.getByRole('button', { name: 'Destinations', exact: true });
      expect((await box(destination)).height).toBeGreaterThanOrEqual(44);
      if (compact)
        expect((await box(destination)).width).toBeCloseTo(headerBox.width - 2 * (padding + 1), 1);

      const mascot = page.locator('img[src="/assets/majo-v12/explore.webp"]').first();
      const mascotBox = await box(mascot);
      expect(mascotBox.width).toBe(
        width <= 360 ? 70 : compact ? 82 : mobile ? 118 : width <= 1120 ? 130 : 144,
      );
      expect(mascotBox.height).toBe(width <= 360 ? 86 : compact ? 94 : mascotBox.width);
      expect(mascotBox.x).toBeGreaterThanOrEqual(
        (await box(heading)).x + (await box(heading)).width,
      );
      await expect(mascot).toHaveCSS('object-fit', 'contain');
      const landscape = header.locator('img[src="/assets/journey-hero-v14.webp"]');
      await expect(landscape).toHaveCSS('object-fit', 'cover');
      await expect(landscape).toHaveCSS('object-position', compact ? '82% 50%' : '85% 52%');
      await expect(landscape).toHaveCSS('opacity', compact ? '0.3' : '0.48');
      await expect(landscape).toHaveCSS(
        'mask-image',
        compact
          ? 'linear-gradient(rgb(0, 0, 0), rgba(0, 0, 0, 0) 88%)'
          : 'linear-gradient(90deg, rgba(0, 0, 0, 0) 35%, rgb(0, 0, 0) 86%)',
      );

      const toolbar = page.getByRole('region', { name: 'Search and filters' });
      const toolbarBox = await box(toolbar);
      expect(toolbarBox.x).toBe(headerBox.x);
      expect(toolbarBox.width).toBe(headerBox.width);
      expect(toolbarBox.y - headerBox.y - headerBox.height).toBe(compact ? 22 : 24);
      const search = page.getByRole('searchbox', { name: 'Search opportunities' });
      const searchBox = await box(search.locator('..'));
      const filter = page.getByRole('button', { name: 'Filters', exact: true });
      const filterBox = await box(filter);
      const filterWidth = 97.89 - (compact ? 4 : 0);
      const searchWidth = toolbarBox.width - 8 - filterWidth;
      expect(filterBox.width).toBeCloseTo(filterWidth, 1);
      expect(searchBox.width).toBeCloseTo(searchWidth, 1);
      expect(searchBox.height).toBe(48);
      expect(filterBox.height).toBe(48);
      expect(searchBox.x).toBe(toolbarBox.x);
      expect(filterBox.y).toBe(searchBox.y);
      expect(filterBox.x - searchBox.x - searchBox.width).toBeCloseTo(8, 1);
      expect(filterBox.x + filterBox.width).toBeCloseTo(toolbarBox.x + toolbarBox.width, 1);
      const icon = search.locator('..').locator('svg');
      expect((await box(icon)).width).toBe(20);
      const input = await box(search);
      expect(input.height).toBe(46);
      expect(input.width).toBeCloseTo(searchWidth - 2 * 13 - 20 - 10, 1);
      expect(searchBox.x + searchBox.width - input.x - input.width).toBeCloseTo(13, 1);
      expect(input.x - (await box(icon)).x - (await box(icon)).width).toBeCloseTo(10, 1);

      const group = page.getByRole('group', { name: 'Opportunity type' });
      const groupBox = await box(group);
      const buttons = group.getByRole('button');
      const labels = ['All', 'Scholarship', 'Admission', 'University'];
      await expect(buttons).toHaveCount(labels.length);
      expect(groupBox.x).toBe(headerBox.x);
      if (compact) expect(groupBox.width).toBe(headerBox.width);
      const buttonPadding = width <= 360 ? 6 : width <= 480 ? 8 : 12;
      const intrinsic = [44.2, 107.16, 98.59, 97.92].map((size) => size - 2 * (12 - buttonPadding));
      // University wraps only when the four labels, gaps and insets cannot fit.
      const wraps = headerBox.width < intrinsic.reduce((sum, item) => sum + item, 22);
      const firstRow = wraps ? 3 : 4;
      const naturalWidth = intrinsic
        .slice(0, firstRow)
        .reduce((sum, item) => sum + item, 10 + 4 * (firstRow - 1));
      const growth = compact ? (headerBox.width - naturalWidth) / firstRow : 0;
      expect(groupBox.height).toBe(wraps ? 102 : 54);
      for (let index = 0; index < labels.length; index++) {
        const button = buttons.nth(index);
        await expect(button).toHaveAccessibleName(labels[index]);
        const bounds = await box(button);
        const secondRow = index === firstRow;
        expect(bounds.width).toBeCloseTo(
          secondRow ? headerBox.width - 10 : intrinsic[index] + growth,
          1,
        );
        if (index === firstRow - 1 || secondRow)
          expect(groupBox.x + groupBox.width - bounds.x - bounds.width).toBeCloseTo(5, 1);
        expect(bounds.height).toBe(44);
        expect(bounds.y).toBe(groupBox.y + 5 + (secondRow ? 48 : 0));
        await expect(button).toHaveCSS('padding-left', `${buttonPadding}px`);
        await expect(button).toHaveCSS('font-size', '14px');
        await expect(button).toHaveAttribute('aria-pressed', index === 0 ? 'true' : 'false');
        if (index > 0 && !secondRow) {
          const previous = await box(buttons.nth(index - 1));
          expect(bounds.x - previous.x - previous.width).toBeCloseTo(4, 1);
        } else expect(bounds.x).toBe(groupBox.x + 5);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(groupBox.x + groupBox.width - 4.9);
      }
      const status = await box(page.getByRole('status'));
      // The count and Sort wrap below the type buttons when they do not fit beside them.
      const below = status.y >= groupBox.y + groupBox.height + 12;
      expect(below || (!compact && status.x >= groupBox.x + groupBox.width + 12)).toBe(true);
    });
  }
}
