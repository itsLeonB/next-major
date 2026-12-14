import { expect } from '@playwright/test';
import { test } from './fixtures/clerk-mock/fixtures';
import programs from '../assets/programs.json' with { type: 'json' };

for (const lang of ['id', 'en']) {
  for (const pending of [false, true]) {
    test('type selection keeps keyboard focus and announces the result: ' + lang + (pending ? ' after pending screen' : ''), async ({ page }) => {
      await page.goto('/explore?lang=' + lang);
      let release = () => {};
      const gate = new Promise<void>(resolve => { release = resolve; });
      if (pending) await page.route('**/_serverFn/**', async route => { await gate; await route.continue(); });
      try {
        const university = page.getByRole('button', { name: lang === 'en' ? 'University' : 'Kampus', exact: true });
        await university.focus();
        await page.keyboard.press('Space');
        if (pending) {
          await expect(page.getByRole('region', { name: lang === 'en' ? 'Loading opportunities' : 'Memuat peluang' })).toHaveAttribute('aria-busy', 'true');
          release();
        }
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
      } finally { release(); }
    });
  }
}

test('a pending filter does not take focus back from another control', async ({ page }) => {
  await page.goto('/explore?lang=en');
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/_serverFn/**', async route => { await gate; await route.continue(); });
  try {
    await page.getByRole('button', { name: 'University', exact: true }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveAttribute('aria-busy', 'true');
    const journey = page.getByRole('link', { name: 'My journey', exact: true });
    await journey.focus();
    release();
    const universities = programs.filter(p => p.type === 'university');
    await expect(page.getByRole('status')).toHaveText(`${universities.length} opportunities`);
    await expect(journey).toBeFocused();
  } finally { release(); }
});
