import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import { listings } from './fixtures/public/catalog';
const universities = listings.filter(p => p.catalogSummary?.kind === 'university');
const admissions = listings.filter(p => p.catalogSummary?.kind === 'admission');
const scholarships = listings.filter(p => p.catalogSummary?.kind === 'scholarship');

for (const lang of ['en']) {
  for (const pending of [false, true]) {
    test('type selection keeps keyboard focus and announces the result: ' + lang + (pending ? ' while server requests stall' : ''), async ({ page }) => {
      await page.goto('/explore?lang=' + lang);
      let release = () => {};
      const gate = new Promise<void>(resolve => { release = resolve; });
      if (pending) await page.route('**/_serverFn/**', async route => { await gate; await route.continue(); });
      try {
        const university = page.getByRole('button', { name: 'University', exact: true });
        await university.focus();
        await page.keyboard.press('Space');
        if (pending) {
          await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveCount(0);
          release();
        }
        await expect(page.getByRole('article')).toHaveCount(Math.min(12, universities.length));
        await expect(university).toBeFocused();
        await expect(page.getByRole('status')).toHaveText(`${universities.length} opportunities`);
        await page.keyboard.press('ArrowLeft');
        const admission = page.getByRole('button', { name: 'Admission', exact: true });
        await expect(admission).toBeFocused();
        await page.keyboard.press('Space');
        await expect(page.getByRole('article')).toHaveCount(Math.min(12, admissions.length));
        await expect(page.getByRole('status')).toHaveText(`${admissions.length} opportunities`);
        await expect(admission).toBeFocused();
        await page.keyboard.press('ArrowLeft');
        await expect(page.getByRole('button', { name: 'Scholarship', exact: true })).toBeFocused();
        await page.keyboard.press('Space');
        await expect(page.getByRole('article')).toHaveCount(Math.min(12, scholarships.length));
        await expect(page.getByRole('status')).toHaveText(`${scholarships.length} opportunities`);
      } finally { release(); }
    });
  }
}

test('a local filter does not take focus back from another control', async ({ page }) => {
  await page.goto('/explore?lang=en');
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/_serverFn/**', async route => { await gate; await route.continue(); });
  try {
    await page.getByRole('button', { name: 'University', exact: true }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('region', { name: 'Loading opportunities' })).toHaveCount(0);
    const journey = page.getByRole('link', { name: 'My journey', exact: true });
    await journey.focus();
    release();
    await expect(page.getByRole('status')).toHaveText(`${universities.length} opportunities`);
    await expect(journey).toBeFocused();
  } finally { release(); }
});
