import { catalogReady, expect, test } from './fixtures/public/fixtures';
import { withHeldHydration } from './fixtures/public-recovery';

test('SSR and hydrated discovery work without Catalog tables or server requests', async ({
  page,
  request,
}) => {
  const html = await request.get('/explore?q=MEXT');
  expect(html.ok()).toBe(true);
  expect(await html.text()).toContain('Japanese Government (MEXT) Scholarship');
  const calls: string[] = [];
  await page.route('**/_serverFn/**', (route) => {
    calls.push(route.request().url());
    return route.abort();
  });
  await withHeldHydration(page, async (release) => {
    await page.goto('/explore?q=MEXT', { waitUntil: 'commit' });
    await expect(page.getByRole('article')).toHaveAccessibleName(
      'Japanese Government (MEXT) Scholarship',
    );
    release();
    await catalogReady(page);
  });
  await page.getByRole('searchbox').fill('Chevening');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(
    page.getByRole('article', { name: 'Chevening Scholarship', exact: true }),
  ).toBeVisible();
  const greenwich = page.getByRole('article', { name: 'University of Greenwich', exact: true });
  await greenwich.getByRole('button', { name: 'View details', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Chevening partner university');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Explore first', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(calls).toEqual([]);
});

test('a missing detail does not lose discovery; retry reads the deployed asset', async ({
  page,
}) => {
  await page.goto('/explore?q=MEXT');
  await catalogReady(page);
  await page.route('**/assets/catalog/v1/*/mext.json', (route) => route.fulfill({ status: 404 }), {
    times: 1,
  });
  const trigger = page
    .getByRole('article')
    .getByRole('button', { name: 'View details', exact: true });
  await trigger.click();
  await expect(page.getByRole('alert')).toContainText('Could not load opportunities.');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(
    page
      .getByRole('dialog')
      .getByRole('heading', { name: 'Japanese Government (MEXT) Scholarship', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('browser hydration and navigation have no runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/explore?lang=en');
  await expect(page.getByRole('article').first()).toBeVisible();
  await catalogReady(page);
  await page.getByRole('link', { name: 'My journey', exact: true }).click();
  await page.getByRole('link', { name: 'Explore first', exact: true }).click();
  await expect(page.getByRole('article').first()).toBeVisible();
  expect(errors).toEqual([]);
});
