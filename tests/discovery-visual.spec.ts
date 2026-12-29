import { expect } from '@playwright/test';
import { chooseDestination, test } from './fixtures/public/fixtures';
import { listings, japanMasters } from './fixtures/public/catalog';

for (const [size, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
})) {
  for (const lang of ['en']) {
    test(`complete discovery pages match Catalog and retained references: ${size}-${lang}`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      const capture = async (state: string) => {
        await page.clock.fastForward(4500);
        await page.evaluate(() => {
          window.scrollTo({ top: 0, behavior: 'instant' });
          (document.activeElement as HTMLElement | null)?.blur();
        });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            Array.from(document.images)
              .filter(
                (img) =>
                  img.getBoundingClientRect().top < innerHeight &&
                  img.getBoundingClientRect().bottom > 0,
              )
              .map((img) => img.decode()),
          );
        });
        const currentCatalog =
          [
            'initial',
            'filters',
            'filtered',
            'scholarship-detail',
            'university-detail',
            'comparison',
          ].includes(state) ||
          (size === 'mobile' && ['empty', 'empty-clean'].includes(state));
        const baseline = currentCatalog ? 'current-catalog' : 'reference';
        await expect
          .soft(page)
          .toHaveScreenshot([baseline, 'discovery', `${size}-${lang}-${state}.png`], {
            fullPage: true,
            threshold: 0.2,
            maxDiffPixelRatio: 0.005,
            maxDiffPixels: undefined,
          });
        expect
          .soft(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            state + ': no page overflow',
          )
          .toBe(true);
      };
      const initial = async () => {
        await page.goto('/explore?lang=' + lang);
        await expect(page.getByRole('article')).toHaveCount(12);
      };
      await initial();
      await expect(page.getByRole('button', { name: 'Admission', exact: true })).toBeVisible();
      await expect(
        page.getByRole('article', { name: 'Chevening Scholarship', exact: true }),
      ).toContainText('Study destinations: United Kingdom');
      await capture('initial');
      await page.getByRole('button', { name: 'Filters', exact: true }).click();
      await capture('filters');
      await chooseDestination(page, 'Japan');
      await page.getByLabel('Degree level', { exact: true }).selectOption('S2');
      await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
      await page.getByLabel('Sort results', { exact: true }).selectOption('qs');
      await expect(page.getByRole('form')).not.toBeVisible();
      await expect(page.getByRole('status')).toHaveText(`${japanMasters.length} opportunities`);
      await capture('filtered');
      await page.getByRole('button', { name: 'Clear all', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText(`${listings.length} opportunities`);
      await page.getByRole('searchbox').fill('MEXT');
      await expect(page.getByRole('status')).toHaveText('1 opportunity');
      await page
        .getByRole('article', { name: 'Japanese Government (MEXT) Scholarship', exact: true })
        .getByRole('button', { name: 'View details', exact: true })
        .click();
      await expect(
        page.getByRole('dialog').getByRole('link', { name: 'Official website', exact: true }),
      ).toBeVisible();
      await capture('scholarship-detail');
      await page.keyboard.press('Escape');
      await page.getByRole('searchbox').fill('Massachusetts Institute');
      await expect(page.getByRole('article')).toHaveCount(1);
      await expect(page.getByRole('article')).toHaveAccessibleName(
        'Massachusetts Institute of Technology (MIT)',
      );
      await page
        .getByRole('article')
        .getByRole('button', { name: 'View details', exact: true })
        .click();
      await expect(
        page.getByRole('dialog').getByRole('link', { name: 'Official website', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('dialog')).toContainText('Cambridge · United States');
      await capture('university-detail');
      await page.keyboard.press('Escape');
      await page.getByRole('searchbox').fill('');
      await expect(page.getByRole('article')).toHaveCount(12);
      await page.getByRole('article').nth(0).getByRole('checkbox').check();
      await page.getByRole('article').nth(1).getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
      await expect(page.getByRole('table')).toBeVisible();
      await capture('comparison');
      await page.keyboard.press('Escape');
      await page.getByRole('searchbox').fill('no-such-opportunity-2026');
      await expect(page.getByRole('article')).toHaveCount(0);
      await capture('empty');
      await page.getByRole('button', { name: 'Destinations', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await capture('destinations');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Clear comparison selection', exact: true }).click();
      await capture('empty-clean');
      await expect(page.locator('img[src="/assets/discovery/majo-rest.svg"]')).toHaveScreenshot(
        ['reference', 'discovery', `${size}-${lang}-empty-art.png`],
        { threshold: 0.3, maxDiffPixelRatio: 0.003, maxDiffPixels: undefined },
      );
    });
  }
}
