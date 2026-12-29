import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

for (const [size, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
})) {
  for (const lang of ['en']) {
    test('static Catalog card is visible: ' + size + '-' + lang, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/explore?lang=' + lang);
      await expect(
        page.getByRole('heading', { name: 'ADB–Japan Scholarship Program', exact: true }),
      ).toBeVisible();
    });
  }
}
