import { chooseOption } from './helpers/select';
import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

for (const [size, viewport] of Object.entries({
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
})) {
  for (const lang of ['en']) {
    test('Calendar shows the static Catalog date grid: ' + size + ' ' + lang, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-07-01T05:00:00Z') });
      await page.goto(`/calendar?lang=${lang}&year=2026&month=7`);
      await expect(page.getByRole('article').first()).toBeVisible();
      await chooseOption(page.getByLabel('Month', { exact: true }), 'April');
      await page.getByRole('button', { name: '7 Apr 2026, 2 dated events', exact: true }).click();
      await chooseOption(page.getByLabel('Year', { exact: true }), '2027');
      await expect(
        page.getByRole('button', { name: '16 Apr 2027, 1 dated events', exact: true }),
      ).toBeVisible();
      await page.getByRole('searchbox').fill('KIP Kuliah');
      await expect(
        page.getByRole('heading', { name: 'No official dates or references for this selection.' }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
}

test('Calendar single-choice pickers support keyboard selection and focus return', async ({
  page,
}) => {
  await page.goto('/calendar?year=2026&month=7');
  const month = page.getByRole('combobox', { name: 'Month', exact: true });
  await month.focus();
  await month.press('Enter');
  await expect(page.getByRole('option', { name: 'July', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('option', { name: 'July', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('option', { name: 'January', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(month).toHaveText('January');
  await expect(month).toBeFocused();
  await expect(page.getByRole('listbox')).toHaveCount(0);
});
