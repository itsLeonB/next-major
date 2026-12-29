import { expect, test } from './fixtures/public/fixtures';

for (const [id, width] of [['sample-data-award', 390]] as const) {
  test('a funded course links to the shared admission process: ' + id, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/explore?detail=' + id);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'MSc Data Systems' })).toBeVisible();
    await expect(dialog).toContainText('Master’s · Data Science, Computer Science');
    await expect(dialog).toContainText('Teaching languages: English');
    await expect(dialog).toContainText('Study locations: United Kingdom, Japan');
    await expect(dialog.getByRole('link', { name: 'Partner College' })).toHaveAttribute(
      'href',
      /detail=partner-college/,
    );
    await expect(dialog.getByRole('link', { name: /MSc Data Systems source/ })).toHaveAttribute(
      'href',
      'https://college.example/data-msc',
    );
    await expect(dialog).toContainText('Other courses may also qualify.');
    await expect(dialog).not.toContainText('MSc Software Engineering');
    await dialog.getByRole('link', { name: 'Sample graduate admissions' }).click();
    await expect(dialog).toContainText('Submit a graduate application online.');
    await expect(dialog.getByRole('heading', { name: 'MSc Data Systems' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'MSc Software Engineering' })).toBeVisible();
    const data = dialog.getByRole('region', { name: 'MSc Data Systems' });
    await expect(data.getByRole('link', { name: 'Sample Data Award' })).toHaveAttribute(
      'href',
      /detail=sample-data-award/,
    );
    await expect(data.getByRole('link', { name: 'Sample Joint Award' })).toHaveAttribute(
      'href',
      /detail=sample-joint-award/,
    );
    await expect(
      dialog.getByRole('region', { name: 'MSc Software Engineering' }),
    ).not.toContainText('Sample Data Award');
    await expect(dialog).not.toContainText('Funding coverage');
  });
}

test('a course from another release cannot supply admission links', async ({ page }) => {
  await page.route('**/programs/data-msc.json', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), version: 'old' } });
  });
  await page.goto('/explore?detail=sample-data-award');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('alert')).toContainText('Could not load this course.');
  await expect(dialog).not.toContainText('Sample graduate admissions');
  await page.unroute('**/programs/data-msc.json');
  await dialog.getByRole('button', { name: 'Try again' }).click();
  await expect(dialog.getByRole('link', { name: 'Sample graduate admissions' })).toBeVisible();
});

test('broad eligibility does not identify a specific Degree Program', async ({ page }) => {
  await page.goto('/explore?detail=sample-field-award');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Eligible fields: Data Science');
  await expect(dialog).toContainText('Eligible field, no course verified.');
  await expect(dialog).not.toContainText('MSc Data Systems');
});
