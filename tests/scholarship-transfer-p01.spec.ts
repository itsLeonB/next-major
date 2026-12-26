import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';

for (const [id, name] of [
  ['academia-sinica', 'Academia Sinica'],
  ['ares', 'Académie de recherche'],
  ['ase-environment', 'ASE Environmental Sustainability Foundation'],
  ['bai-xian-asia', 'Bai Xian Asia Institute'],
  ['beijing-government', 'Beijing Municipal Government'],
] as const) test(`P01 ${id} creates no listing without an Opportunity`, async ({ page, request }) => {
  const index = await (await request.get('/assets/catalog/v1/discovery.json')).json();
  expect(index.entries.filter((entry: { id: string }) => entry.id === id)).toEqual([]);
  await page.goto('/explore?q=' + encodeURIComponent(name) + '&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await expect(page.getByRole('article')).toHaveCount(0);
});
