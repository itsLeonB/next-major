import { chooseCatalogOption } from './catalog-picker';
import { expect, type Page } from '@playwright/test';
import { catalogReady, chooseDestination, test } from './fixtures/public/fixtures';
import { comparison, japanMasters, listings, usa } from './fixtures/public/catalog';

async function expectPage(page: Page, names: string[]) {
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(cards.nth(index)).toHaveAccessibleName(name);
    await expect(cards.nth(index)).toBeVisible();
  }
}

for (const lang of ['en'] as const) {
  test('the public Catalog paginates the fixture YAML listings: ' + lang, async ({ page }) => {
    await page.goto('/explore?lang=' + lang);
    await catalogReady(page);
    await expect(page.getByRole('status').first()).toHaveText(`${listings.length} opportunities`);
    for (let offset = 0; offset < listings.length; offset += 12) {
      if (offset) await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expectPage(page, listings.slice(offset, offset + 12));
    }
  });
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    test(`search, filters, ranking order and reset: ${lang}-${viewport.width}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/explore?lang=' + lang);
      await catalogReady(page);
      const search = page.getByRole('searchbox');
      await search.fill('  MEXT  ');
      await expect(
        page.getByRole('article', { name: 'Japanese Government (MEXT) Scholarship', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('status')).toHaveText('1 opportunity');
      await expect(search).toBeFocused();
      await search.fill('<script>no-such-opportunity</script>');
      await expect(page.getByRole('article')).toHaveCount(0);
      await expect(page.getByRole('status')).toHaveText('0 opportunities');
      await page.getByRole('button', { name: 'Reset filters', exact: true }).click();
      await expect(search).toHaveValue('');
      await expect(search).toBeFocused();
      const filter = page.getByRole('button', { name: 'Filters', exact: true });
      await filter.click();
      await expect(filter).toHaveAttribute('aria-expanded', 'true');
      await chooseDestination(page, 'Japan');
      await chooseCatalogOption(page, 'Degree level', 'Master’s');
      await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText(`${japanMasters.length} opportunities`);
      await expect(filter).toBeFocused();
      await expect(filter).toHaveAttribute('aria-expanded', 'false');
      await chooseCatalogOption(page, 'Sort results', 'QS rank');
      await expectPage(page, japanMasters);
      await expect(page.locator('[aria-live=polite]').last()).toContainText('Filters applied.');
      await page.getByRole('button', { name: 'Remove filter ' + 'Japan', exact: true }).click();
      await expect(filter).toBeFocused();
      await page.getByRole('button', { name: 'Clear all', exact: true }).click();
      await expect(page.getByRole('status')).toContainText(String(listings.length));
      await expect(search).toBeFocused();
      await filter.click();
      await chooseDestination(page, 'United Kingdom');
      await page.getByRole('button', { name: 'Reset choices', exact: true }).click();
      await expect(page.getByLabel('Destination', { exact: true })).toHaveValue('');
      await expect(page.getByLabel('Destination', { exact: true })).toBeFocused();
      await expect(
        page.getByRole('button', { name: 'Remove United Kingdom', exact: true }),
      ).toHaveCount(0);
    });

    test(`public comparisons retain selection across pages and enforce 2–3 choices: ${lang}-${viewport.width}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto('/explore?lang=' + lang);
      await catalogReady(page);
      const checkbox = (name: string) =>
        page.getByRole('article', { name, exact: true }).getByRole('checkbox');
      const [first, second, third, fourth] = listings;
      await checkbox(first!).focus();
      await page.keyboard.press('Space');
      const tray = page.getByRole('complementary', { name: 'Comparison selection' });
      await expect(tray.getByRole('button', { name: 'Compare', exact: true })).toBeDisabled();
      await checkbox(second!).check();
      await checkbox(third!).check();
      await checkbox(fourth!).click();
      await expect(checkbox(fourth!)).not.toBeChecked();
      await expect(page.getByRole('alert')).toHaveText(
        'Choose up to 3 opportunities to keep the comparison clear.',
      );
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Study opportunities' })).toBeFocused();
      await page.getByRole('button', { name: 'Previous', exact: true }).click();
      await expect(checkbox(first!)).toBeChecked();
      const compare = tray.getByRole('button', { name: 'Compare (3)', exact: true });
      await compare.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(
        dialog.getByRole('heading', { name: 'More informed choices.', exact: true }),
      ).toBeFocused();
      for (const source of comparison) {
        await expect(dialog.getByRole('columnheader', { name: source.name })).toBeVisible();
        await expect(dialog.getByRole('cell', { name: source.funding, exact: true })).toBeVisible();
        await expect(
          dialog.getByRole('link', {
            name: new RegExp(source.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
          }),
        ).toHaveAttribute('href', source.url);
      }
      await page.keyboard.press('Escape');
      await expect(compare).toBeFocused();
      await tray.getByRole('button', { name: 'Clear comparison selection', exact: true }).click();
      await expect(tray).not.toBeVisible();
      await expect(page.getByRole('searchbox')).toBeFocused();
      await expect(checkbox(first!)).not.toBeChecked();
    });

    test(`destinations and every sort remain public: ${lang}-${viewport.width}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      const writes: string[] = [];
      page.on('request', (request) => {
        if (request.url().includes('/_serverFn/') && request.method() !== 'GET')
          writes.push(request.url());
      });
      await page.goto('/explore?lang=' + lang);
      await catalogReady(page);
      const destinations = page.getByRole('button', { name: 'Destinations', exact: true });
      await destinations.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('heading', { level: 3 })).toHaveCount(13);
      await dialog
        .getByRole('button')
        .filter({ has: page.getByRole('heading', { name: 'United States', exact: true }) })
        .click();
      await expect(page.getByRole('status')).toHaveText('4 opportunities');
      await expect(page.getByRole('main')).toBeFocused();
      for (const sort of ['name', 'the', 'qs', 'recommended'] as const) {
        await chooseCatalogOption(
          page,
          'Sort results',
          {
            name: 'Name A–Z',
            the: 'THE rank',
            qs: 'QS rank',
            recommended: 'Your preferences first',
          }[sort],
        );
        await expectPage(page, usa[sort]);
      }
      await page
        .getByRole('article')
        .first()
        .getByRole('button', { name: /^Save / })
        .click();
      await expect(page.getByRole('dialog')).toContainText('Sign in with an email code');
      expect(writes).toEqual([]);
      expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    });

    test(`university rankings, unknown levels, official links and source notes: ${lang}-${viewport.width}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      const source = {
        name: 'University of Oxford',
        summary: 'Explore graduate study at Oxford.',
        url: 'https://www.ox.ac.uk/admissions',
      };
      await page.goto('/explore?' + new URLSearchParams({ lang, q: source.name }));
      await catalogReady(page);
      const card = page.getByRole('article', { name: source.name, exact: true });
      await expect(card).toContainText('Check study levels with the university');
      await card.getByRole('button', { name: 'View details', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText(source.summary, { exact: true })).toBeVisible();
      await expect(dialog).toContainText('University of Oxford');
      await expect(
        dialog.getByRole('link', { name: 'Provider website', exact: true }),
      ).toHaveAttribute('href', source.url);
      const link = dialog.getByRole('link', { name: 'Official website', exact: true });
      await expect(link).toHaveAttribute('href', source.url);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(
        dialog.getByRole('link', { name: /QS World University Rankings/ }),
      ).toHaveAttribute('href', 'https://ranking.example/qs/4');
      await expect(
        dialog.getByRole('link', { name: /Times Higher Education World University Rankings/ }),
      ).toHaveAttribute('href', 'https://ranking.example/the/1');
    });
  }
}

for (const lang of ['en']) {
  test(
    'detail and comparison save entries require login without anonymous records: ' + lang,
    async ({ page }) => {
      const writes: string[] = [];
      page.on('request', (request) => {
        if (request.url().includes('/_serverFn/') && request.method() !== 'GET')
          writes.push(request.url());
      });
      await page.goto('/explore?lang=' + lang);
      await catalogReady(page);
      await page
        .getByRole('article')
        .first()
        .getByRole('button', { name: 'View details', exact: true })
        .click();
      const save = page.getByRole('button', { name: 'Save & start a plan', exact: true });
      await save.click();
      await expect(page.getByRole('dialog').last()).toContainText('Sign in with an email code');
      await page.keyboard.press('Escape');
      await expect(save).toBeFocused();
      await page.keyboard.press('Escape');
      await page.getByRole('article').nth(0).getByRole('checkbox').check();
      await page.getByRole('article').nth(1).getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
      const saveChoices = page.getByRole('button', {
        name: 'Save choices & continue',
        exact: true,
      });
      await saveChoices.click();
      await expect(page.getByRole('dialog').last()).toContainText('Sign in with an email code');
      await page.keyboard.press('Escape');
      await expect(saveChoices).toBeFocused();
      expect(writes).toEqual([]);
    },
  );
}

test('route validation handles malformed inputs, unknown countries, page limits and empty search safely', async ({
  page,
}) => {
  await page.goto(
    '/explore?lang=en&detail=!!&type=invalid&sort=invalid&degree=S9&country=../outside&page=-4&q=%3Cscript%3Ebad%3C/script%3E',
  );
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('searchbox')).toHaveValue('<script>bad</script>');
  await page.goto('/explore?lang=en&country=not-a-country');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
  await page.goto('/explore?lang=en&page=100000');
  const last = listings.slice(Math.floor((listings.length - 1) / 12) * 12);
  await expectPage(page, last);
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await page.goto('/explore?lang=en&page=NaN&q=' + 'x'.repeat(251));
  await expect(page.getByRole('status')).toHaveText(`${listings.length} opportunities`);
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('destination picker keeps unlisted picks, selects on Enter and follows chip removal', async ({
  page,
}) => {
  await page.goto(
    '/explore?country=japan&moreCountries=' + encodeURIComponent(JSON.stringify(['iceland'])),
  );
  await catalogReady(page);
  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  const input = page.getByRole('combobox', { name: 'Destination', exact: true });
  await filters.click();
  await expect(page.getByRole('button', { name: 'Remove Iceland', exact: true })).toBeVisible();
  await input.fill('Singapore');
  await input.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove Singapore', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove filter Japan', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Japan', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Remove filter Iceland', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Remove filter Singapore', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove filter Japan', exact: true })).toHaveCount(
    0,
  );
});
