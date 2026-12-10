import { test, expect } from '@playwright/test';

for (const lang of ['id', 'en']) {
  test('type selection keeps keyboard focus and announces the result: ' + lang, async ({ page }) => {
    await page.goto('/explore?lang=' + lang);
    const university = page.getByRole('button', { name: lang === 'en' ? 'University' : 'Kampus', exact: true });
    await university.focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('article')).toHaveCount(0);
    await expect(university).toBeFocused();
    await expect(page.getByRole('status')).toHaveText(lang === 'en' ? '0 opportunities' : '0 peluang');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Space');
    await expect(page.getByRole('article')).toHaveCount(1);
    await expect(page.getByRole('status')).toHaveText(lang === 'en' ? '1 opportunity' : '1 peluang');
  });
}
