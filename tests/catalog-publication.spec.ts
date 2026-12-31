import { catalogReady, test, expect } from './fixtures/public/fixtures';

for (const width of [390, 1440]) {
  test(`a cached discovery index rejects incompatible details and comparisons: ${width}`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const index = await (await request.get('/assets/catalog/v2/discovery.json')).json();
    const path = `/assets/catalog/v2/${index.version}/chevening.json`;
    const current = await (await request.get(path)).json();
    expect(current.version).toBe(index.version);
    await page.goto('/explore');
    await catalogReady(page);
    const card = page.getByRole('article', { name: 'Chevening Scholarship', exact: true });
    const details = card.getByRole('button', { name: 'View details', exact: true });
    const dialog = page.getByRole('dialog');
    await details.click();
    await expect(
      dialog.getByRole('link', { name: 'Official website', exact: true }),
    ).toHaveAttribute('href', current.card.url);
    await page.keyboard.press('Escape');
    await expect(details).toBeFocused();
    await card.getByRole('checkbox').check();
    await page.getByRole('article').first().getByRole('checkbox').check();
    const compare = page.getByRole('button', { name: 'Compare (2)', exact: true });
    await compare.click();
    await expect(dialog.getByRole('table')).toContainText(current.card.funding);
    await page.keyboard.press('Escape');
    await expect(compare).toBeFocused();

    await page.route(path, (route) =>
      route.fulfill({
        json: {
          ...current,
          version: 'another-release',
          card: { ...current.card, name: 'Incompatible Scholarship' },
        },
      }),
    );
    await compare.click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(dialog.getByRole('table')).toHaveCount(0);
    await expect(
      dialog.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(compare).toBeFocused();
    await details.click();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(dialog).not.toContainText('Incompatible Scholarship');
    await expect(dialog.getByRole('link', { name: 'Official website', exact: true })).toHaveCount(
      0,
    );
    await expect(
      dialog.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toHaveCount(0);
    await page.unroute(path);
    await dialog.getByRole('button', { name: 'Try again', exact: true }).click();
    await expect(
      dialog.getByRole('link', { name: 'Official website', exact: true }),
    ).toHaveAttribute('href', current.card.url);
    await page.keyboard.press('Escape');
    await expect(details).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
