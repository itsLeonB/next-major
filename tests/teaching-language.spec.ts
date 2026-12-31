import { expect } from '@playwright/test';
import { catalogReady, test } from './fixtures/public/fixtures';

for (const [type, name] of [
  ['university', 'University of Oxford'],
  ['admission', 'Oxford graduate admissions'],
  ['scholarship', 'Chevening Scholarship'],
] as const) {
  test(`${type} supports plain English filtering without Likely or invented Study Options`, async ({
    page,
  }) => {
    await page.goto(
      '/explore?' +
        new URLSearchParams({ type, q: name, teachingLanguage: 'English', country: 'uk' }),
    );
    await catalogReady(page);
    const card = page.getByRole('article', { name, exact: true });
    await expect(card).toBeVisible();
    await expect(card).toContainText('Teaching languages: English');
    const provenance =
      type === 'university'
        ? 'Country default — university teaching languages not verified'
        : 'Country default — course language not verified';
    await expect(card).toContainText(provenance);
    await expect(card).not.toContainText('Confirmed Match');
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const language = page.getByRole('combobox', { name: 'Teaching language', exact: true });
    await expect(page.getByRole('button', { name: 'Remove English', exact: true })).toBeVisible();
    await language.click();
    await expect(page.getByRole('option', { name: /assumed|not verified|default/i })).toHaveCount(
      0,
    );
    await language.press('Escape');
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await card.getByRole('button', { name: 'View details', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText(provenance);
  });
}

test('language selection survives every listing-type change while incompatible study filters reset', async ({
  page,
}) => {
  await page.goto(
    '/explore?type=scholarship&teachingLanguage=English&subject=Technology&studyMode=coursework&noDeparture=true',
  );
  await catalogReady(page);
  const types = page.getByRole('group', { name: 'Opportunity type', exact: true });
  for (const type of ['University', 'Admission', 'All', 'Scholarship']) {
    await types.getByRole('button', { name: type, exact: true }).click();
    await expect(page).toHaveURL(/teachingLanguage=(?:English|%5B%22English%22%5D)/);
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get('subject') === '[]' &&
        !url.searchParams.get('studyMode') &&
        url.searchParams.get('noDeparture') === 'false',
    );
    await expect(
      page.getByRole('button', { name: 'Remove filter English', exact: true }),
    ).toBeVisible();
    await page.reload();
    await catalogReady(page);
    await expect(page).toHaveURL(/teachingLanguage=(?:English|%5B%22English%22%5D)/);
  }
});

test('each Canadian default matches without Likely; destination and language must refer to Canada', async ({
  page,
}) => {
  for (const teachingLanguage of ['English', 'French']) {
    await page.goto(
      '/explore?' +
        new URLSearchParams({
          type: 'university',
          q: 'World College',
          country: 'canada',
          teachingLanguage,
        }),
    );
    await catalogReady(page);
    const card = page.getByRole('article', { name: 'World College', exact: true });
    await expect(card).toBeVisible();
    await expect(card).toContainText('Teaching languages: English, French');
    await expect(card).toContainText(
      'Country default — university teaching languages not verified',
    );
  }
  await page.goto(
    '/explore?type=university&q=World+College&country=france&teachingLanguage=French',
  );
  await catalogReady(page);
  await expect(page.getByRole('article')).toHaveCount(0);
});
