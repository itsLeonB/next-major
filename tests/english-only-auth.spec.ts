import { expect } from '@playwright/test';
import { test, signInStudent, sql } from './fixtures/clerk-mock/fixtures';
import { students } from './fixtures/clerk-mock/principal';

for (const width of [390])
  test(`legacy preferences preserve motion and private Student text: ${width}`, async ({
    page,
    studentA,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await sql(
      `INSERT INTO student_preferences (student_id, language, reduced_motion, version) VALUES ('${students[0].userId}', 'id', 1, 1)`,
    );
    await signInStudent(page, studentA, 'en', '/explore?lang=id');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page
      .getByRole('button', { name: 'Open plan Chevening Scholarship', exact: true })
      .click();
    const notes =
      'Catatan pribadiku: Jepang 日本語 <b>tetap teks</b> https://example.org/sumber?bahasa=id';
    await page.getByRole('textbox', { name: 'Notes to yourself', exact: true }).fill(notes);
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Notes saved' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue(
      notes,
    );
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.goto('/calendar?lang=id');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Calendar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.goto('/settings?lang=id');
    await expect(page.getByRole('checkbox', { name: /^Reduce motion/ })).toBeChecked();
    await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' }),
    ).toBeVisible();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('checkbox', { name: /^Reduce motion/ })).toBeChecked();
  });
