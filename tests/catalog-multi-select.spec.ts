import { expect } from '@playwright/test';
import { catalogReady, chooseDestination, test } from './fixtures/public/fixtures';
import { chooseCatalogOption } from './catalog-picker';
import { closePicker } from './helpers/select';

for (const width of [320, 390, 1440]) {
  test(`Sort dropdown fits long options beside a compact selection: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/explore?sort=qs');
    await catalogReady(page);
    const sort = page.getByRole('combobox', { name: 'Sort results', exact: true });
    const trigger = await sort.boundingBox();
    await sort.click();
    const longest = page.getByRole('option', { name: 'Your preferences first', exact: true });
    await expect(longest).toBeVisible();
    const popup = page.getByRole('listbox').locator('..');
    await expect(popup).not.toHaveAttribute('data-starting-style');
    const panel = await popup.boundingBox();
    expect(panel!.width).toBeGreaterThanOrEqual(trigger!.width);
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(width);
    expect((await longest.boundingBox())!.height).toBeLessThan(44);
    await longest.click();
    await expect(page).toHaveURL(/sort=recommended/);
  });
}

for (const width of [1440, 390]) {
  test(`Escape preserves selections while Clear and chip removal still work: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/explore?country=japan&subject=Technology&teachingLanguage=English');
    await catalogReady(page);
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    for (const [label, name, clearLabel] of [
      ['Destination', 'Japan', 'destinations'],
      ['Apply from', 'Indonesia', 'application countries'],
      ['Subject or group', 'Technology', 'subjects'],
      ['Teaching language', 'English', 'teaching languages'],
    ]) {
      const input = page.getByRole('combobox', { name: label, exact: true });
      const chip = page.getByRole('button', { name: 'Remove ' + name, exact: true });
      await input.click();
      await expect(input).toHaveAttribute('aria-expanded', 'true');
      await input.press('Escape');
      await expect(input).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('[role="listbox"]')).toHaveCount(0);
      await expect(chip).toBeVisible();
      await input.press('Escape');
      await expect(chip).toBeVisible();
      await page.getByRole('button', { name: 'Clear ' + clearLabel, exact: true }).click();
      await expect(chip).toHaveCount(0);
      await input.fill(name);
      await page.getByRole('option', { name, exact: true }).click();
      await closePicker(input);
      await expect(chip).toBeVisible();
      await chip.click();
      await expect(chip).toHaveCount(0);
    }
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get('applyFrom') === '[]' &&
        url.searchParams.get('subject') === '[]' &&
        url.searchParams.get('teachingLanguage') === '[]' &&
        url.searchParams.get('country') === '',
    );
  });

  test(`searchable filters keep multiple choices, pending drafts and explicit clears: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/explore?type=scholarship');
    await catalogReady(page);
    const open = page.getByRole('button', { name: 'Filters', exact: true });
    const apply = page.getByRole('button', { name: 'Apply filters', exact: true });
    await open.click();
    for (const [label, choices] of [
      ['Apply from', ['Japan']],
      ['Subject or group', ['Technology', 'Computer Science']],
      ['Teaching language', ['English']],
    ] as const) {
      const input = page.getByRole('combobox', { name: label, exact: true });
      for (const name of choices) {
        await input.fill(name);
        await expect(page.getByRole('option', { name, exact: true })).toBeVisible();
        await input.press('Enter');
        await expect(
          page.getByRole('button', { name: 'Remove ' + name, exact: true }),
        ).toBeVisible();
      }
      await closePicker(input);
    }
    await apply.click();
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get('applyFrom') === '["indonesia","japan"]' &&
        url.searchParams.get('subject') === '["Technology","Computer Science"]' &&
        url.searchParams.get('teachingLanguage') === '["English"]',
    );
    await page.reload();
    await catalogReady(page);
    await open.click();
    for (const name of ['Indonesia', 'Japan', 'Technology', 'Computer Science', 'English']) {
      await expect(page.getByRole('button', { name: 'Remove ' + name, exact: true })).toBeVisible();
    }
    const language = page.getByRole('combobox', { name: 'Teaching language', exact: true });
    await language.fill('French');
    await language.press('Enter');
    await closePicker(language);
    await page.getByRole('button', { name: 'Remove filter English', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove English', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove French', exact: true })).toBeVisible();
    await language.fill('no-such-language');
    await expect(page.getByText('No teaching languages match.', { exact: true })).toBeVisible();
    await language.fill('');
    await closePicker(language);
    await page.getByRole('button', { name: 'Clear application countries', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Apply from', exact: true })).toHaveAttribute(
      'placeholder',
      'Any application location',
    );
    await apply.click();
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get('applyFrom') === '[]' &&
        url.searchParams.get('teachingLanguage') === '["French"]',
    );
    await page.reload();
    await catalogReady(page);
    await expect(
      page.getByRole('button', { name: 'Remove filter Any application location', exact: true }),
    ).toBeVisible();
    await open.click();
    await expect(page.getByRole('combobox', { name: 'Apply from', exact: true })).toHaveAttribute(
      'placeholder',
      'Any application location',
    );
    await page.getByRole('button', { name: 'Reset choices', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Remove Indonesia', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('removing Any application location keeps pending countries', async ({ page }) => {
  await page.goto('/explore?applyFrom=[]');
  await catalogReady(page);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await chooseCatalogOption(page, 'Apply from', 'Japan');
  await page
    .getByRole('button', { name: 'Remove filter Any application location', exact: true })
    .click();
  await expect(page.getByRole('button', { name: 'Remove Japan', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Indonesia', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get('applyFrom') === '["japan"]');
});

test('Clear all resets an open draft as well as applied filters', async ({ page }) => {
  await page.goto('/explore?subject=Technology&teachingLanguage=English');
  await catalogReady(page);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Technology', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remove English', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('subject') === '[]' && url.searchParams.get('teachingLanguage') === '[]',
  );
});

test('listing-type changes clear incompatible draft filters and keep languages', async ({
  page,
}) => {
  await page.goto('/explore?type=scholarship');
  await catalogReady(page);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await chooseCatalogOption(page, 'Subject or group', 'Technology');
  await chooseCatalogOption(page, 'Teaching language', 'English');
  await page
    .getByRole('group', { name: 'Opportunity type', exact: true })
    .getByRole('button', { name: 'University', exact: true })
    .click();
  await expect(page.getByRole('combobox', { name: 'Subject or group', exact: true })).toHaveCount(
    0,
  );
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('subject') === '[]' &&
      url.searchParams.get('teachingLanguage') === '["English"]',
  );
  await expect(page.getByRole('article').first()).toBeVisible();
});

test('listing-type changes keep applied and pending destinations', async ({ page }) => {
  await page.goto(
    '/explore?type=scholarship&country=japan&moreCountries=' + encodeURIComponent('["canada"]'),
  );
  await catalogReady(page);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await chooseDestination(page, 'France');
  await closePicker(page.getByRole('combobox', { name: 'Destination', exact: true }));
  await page
    .getByRole('group', { name: 'Opportunity type', exact: true })
    .getByRole('button', { name: 'University', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Remove filter Canada', exact: true }),
  ).toBeVisible();
  for (const name of ['Japan', 'Canada', 'France'])
    await expect(page.getByRole('button', { name: 'Remove ' + name, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('country') === 'japan' &&
      url.searchParams.get('moreCountries') === '["canada","france"]',
  );
});
