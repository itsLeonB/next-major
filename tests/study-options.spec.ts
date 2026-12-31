import { chooseCatalogOption } from './catalog-picker';
import { expect } from '@playwright/test';
import { catalogReady, chooseDestination, test } from './fixtures/public/fixtures';

for (const width of [1440, 390]) {
  test(`All exposes study filters and preserves them through Scholarship and reload: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/explore');
    await catalogReady(page);
    const open = page.getByRole('button', { name: 'Filters', exact: true });
    await open.click();
    await chooseCatalogOption(page, 'Teaching language', 'English');
    await chooseCatalogOption(page, 'Subject or group', 'Technology');
    await page
      .getByRole('checkbox', { name: 'No scholarship requirement to leave', exact: true })
      .check();
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    const type = page.getByRole('group', { name: 'Opportunity type', exact: true });
    for (const view of ['Scholarship', 'All']) {
      await type.getByRole('button', { name: view, exact: true }).click();
      await expect(page).toHaveURL(/teachingLanguage=(?:English|%5B%22English%22%5D)/);
      await expect(page).toHaveURL(/subject=(?:Technology|%5B%22Technology%22%5D)/);
      await expect(page).toHaveURL(/noDeparture=true/);
      for (const label of ['English', 'Technology', 'No scholarship requirement to leave']) {
        await expect(
          page.getByRole('button', { name: 'Remove filter ' + label, exact: true }),
        ).toBeVisible();
      }
    }
    const shared = page.url();
    await page.reload();
    await catalogReady(page);
    await expect(page).toHaveURL(shared);
    await open.click();
    await expect(page.getByRole('button', { name: 'Remove English', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Remove Technology', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('checkbox', { name: 'No scholarship requirement to leave', exact: true }),
    ).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('one course must offer the selected language at the selected campus', async ({ page }) => {
  await page.goto('/explore?type=scholarship');
  await catalogReady(page);
  const open = page.getByRole('button', { name: 'Filters', exact: true });
  const apply = page.getByRole('button', { name: 'Apply filters' });
  const award = page.getByRole('article', { name: 'World Study Award' });
  await open.click();
  await chooseCatalogOption(page, 'Degree level', 'Master’s');
  await chooseCatalogOption(page, 'Master’s study', 'Coursework');
  await chooseCatalogOption(page, 'Subject or group', 'Technology');
  await chooseCatalogOption(page, 'Teaching language', 'English');
  await chooseCatalogOption(page, 'Degree program', 'MSc Computing');
  await chooseDestination(page, 'Africa');
  await apply.click();
  await expect(award).toContainText('MSc Computing');
  await expect(award).toContainText('Computer Science · English · Kenya');
  await expect(award.getByRole('link', { name: 'Study terms' })).toHaveAttribute(
    'href',
    'https://study.example/award',
  );
  await page.reload();
  await catalogReady(page);
  await open.click();
  await chooseCatalogOption(page, 'Master’s study', 'Any');
  await page.getByRole('button', { name: 'Clear destinations' }).click();
  await chooseDestination(page, 'France');
  await apply.click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await open.click();
  await chooseCatalogOption(page, 'Teaching language', 'French');
  await chooseCatalogOption(page, 'Master’s study', 'Research');
  await apply.click();
  await expect(award).toContainText('Computer Science · French · France');
  await expect(award).toContainText('SCHOLARSHIP · France');
  await open.click();
  await page.getByRole('button', { name: 'Clear destinations' }).click();
  await chooseDestination(page, 'Canada');
  await apply.click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('a group rule covers a region search but not a named course or specific subject', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/explore?type=scholarship');
  await catalogReady(page);
  const open = page.getByRole('button', { name: 'Filters', exact: true });
  const apply = page.getByRole('button', { name: 'Apply filters' });
  await open.click();
  await chooseDestination(page, 'Japan');
  await chooseDestination(page, 'Europe');
  await chooseCatalogOption(page, 'Subject or group', 'Technology');
  await chooseCatalogOption(page, 'Teaching language', 'English');
  await apply.click();
  const award = page.getByRole('article', { name: 'World Study Award' });
  await expect(award).toContainText('Eligible field, no course verified');
  await expect(award).toContainText('Technology · English · United Kingdom');
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('dialog')).toContainText('Technology · English · United Kingdom');
  await page.keyboard.press('Escape');
  await open.click();
  await chooseCatalogOption(page, 'Degree program', 'MSc Computing');
  await apply.click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await open.click();
  await chooseCatalogOption(page, 'Degree program', 'Any');
  await chooseCatalogOption(page, 'Subject or group', 'Computer Science');
  await apply.click();
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.getByRole('button', { name: 'Remove filter Europe' }).click();
  await expect(page.getByRole('button', { name: 'Remove filter Japan' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
