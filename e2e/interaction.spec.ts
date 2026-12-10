import { test, expect } from '@playwright/test';
import programs from '../assets/programs.json' with { type: 'json' };

for (const lang of ['id', 'en']) {
  test('type selection keeps keyboard focus and announces the result: ' + lang, async ({ page }) => {
    await page.goto('/explore?lang=' + lang);
    const university = page.getByRole('button', { name: lang === 'en' ? 'University' : 'Kampus', exact: true });
    await university.focus();
    await page.keyboard.press('Space');
    const universities = programs.filter(p => p.type === 'university');
    await expect(page.getByRole('article')).toHaveCount(Math.min(12, universities.length));
    await expect(university).toBeFocused();
    await expect(page.getByRole('status')).toHaveText(lang === 'en' ? `${universities.length} opportunities` : `${universities.length} peluang`);
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('button', { name: lang === 'en' ? 'Scholarship' : 'Beasiswa', exact: true })).toBeFocused();
    await page.keyboard.press('Space');
    const scholarships = programs.filter(p => p.type === 'scholarship');
    await expect(page.getByRole('article')).toHaveCount(Math.min(12, scholarships.length));
    await expect(page.getByRole('status')).toHaveText(lang === 'en' ? `${scholarships.length} opportunities` : `${scholarships.length} peluang`);
  });
}
