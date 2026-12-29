import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
for (const [size, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
})) {
  for (const lang of ['en']) {
    test('retained shell and static Catalog card: ' + size + '-' + lang, async ({ page }) => {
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
            .map((image) => image.decode().catch(() => {})),
        );
      });
      for (const [name, locator] of Object.entries({
        sidebar: page.locator('.sidebar'),
        topbar: page.locator('.topbar'),
        card: page.getByRole('article', { name: 'ADB–Japan Scholarship Program', exact: true }),
      })) {
        if (name === 'card') {
          await locator.evaluate((element) => element.setAttribute('data-reference-card', ''));
          await page.addStyleTag({
            content:
              'body * { visibility:hidden !important } [data-reference-card], [data-reference-card] * { visibility:visible !important }',
          });
          await locator.evaluate((element) => {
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
        await expect
          .soft(locator)
          .toHaveScreenshot(
            [
              name === 'card' ? 'current-catalog' : name === 'sidebar' ? 'english' : 'reference',
              size + '-' + lang + '-' + name + '.png',
            ],
            name === 'card'
              ? { threshold: 0.3, maxDiffPixelRatio: 0.01, maxDiffPixels: undefined }
              : {},
          );
      }
    });
  }
}
