import { expect, test } from './fixtures/public/fixtures';

for (const width of [390, 1440]) test('Round terms, Route deadlines and independent evidence at ' + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/explore?q=Commonwealth&detail=commonwealth-masters');
  const dialog = page.getByRole('dialog');
  const past = dialog.getByRole('region', { name: 'Sample 2024 award' });
  await expect(past).toBeVisible();
  await expect(dialog).not.toContainText('No upcoming Application Round');
  for (const text of ['Application window: 2023-10-01 to 2023-12-31', 'Study intake: 2024-09', 'Final-year students',
    'Tuition only', 'Transcript', 'Reference letter', 'Panel review', 'Round facts: Confirmed',
    'Last checked: 2023-10-15', 'Last successful official verification: 2023-10-12']) await expect(past).toContainText(text);
  await expect(past.getByRole('link', { name: 'Official announcement 1' })).toHaveAttribute('href', 'https://provider.example/announcement');
  const embassy = past.getByRole('region', { name: 'Embassy' });
  await expect(embassy).toContainText('Local endorsement');
  await expect(embassy).toContainText('Deadline: 2023-11-01');
  await expect(embassy).toContainText('Route facts: Unconfirmed');
  await expect(embassy).toContainText('Secondary evidence — check official sources before acting.');
  await expect(embassy).toContainText('Last checked: 2023-10-16');
  await expect(embassy).not.toContainText('Last successful official verification');
  const university = past.getByRole('region', { name: 'University' });
  await expect(university).toContainText('Supervisor approval');
  await expect(university).toContainText('Deadline: 2023-12-10');
  await expect(university).toContainText('Route facts: Conflicting sources');
  await expect(university).toContainText('Last checked: 2023-11-22');
  await expect(university).toContainText('Last successful official verification: 2023-11-10');
  await expect(university).toContainText('Deadline — prior value retained: 2023-12-10');
  await expect(university.getByRole('link').filter({ hasText: '2023-12-11' })).toHaveAttribute('href', 'https://provider.example/deadlines');
  await expect(university.getByRole('link').filter({ hasText: '2023-12-14' })).toHaveAttribute('href', 'https://provider.example/faq');
  const later = dialog.getByRole('region', { name: 'Sample 2025 award' });
  await expect(later).toContainText('Application window: Unknown');
  await expect(later).toContainText('Study intake: Unknown');
  await expect(later).toContainText('Round facts: Conflicting sources');
  await expect(later).toContainText('Funding — prior value retained: Travel grant');
  await expect(later.getByRole('link').filter({ hasText: 'Full travel costs' })).toHaveAttribute('href', 'https://provider.example/guide');
  await expect(later.getByRole('link').filter({ hasText: 'Half travel costs' })).toHaveAttribute('href', 'https://provider.example/fees');
  await expect(later).not.toContainText('Panel review');
  await page.goto('/explore?q=Oxford&detail=oxford-graduate');
  const admission = dialog.getByRole('region', { name: 'Sample 2024 admission' });
  await expect(admission).toContainText('Round facts: Unconfirmed');
  await expect(admission).toContainText('Secondary evidence — check official sources before acting.');
  await expect(dialog).not.toContainText('Sample 2024 award');
});
