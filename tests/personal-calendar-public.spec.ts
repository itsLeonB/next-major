import { expect } from '@playwright/test';
import { test } from './fixtures/public/fixtures';
import { sql, publish } from './fixtures/public/control';

for (const lang of ['en'])
  test(`guest event entry requires login and returns focus without saving: ${lang}`, async ({
    page,
  }) => {
    const writes: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes('/_serverFn/'))
        writes.push(request.url());
    });
    await page.goto('/calendar?lang=' + lang + '&year=2026&month=7');
    const section = page.getByRole('region', { name: 'Your personal dates', exact: true });
    await expect(section).toContainText('Sign in to see your personal dates.');
    await expect(section.getByRole('article')).toHaveCount(0);
    const add = section.getByRole('button', { name: 'Add event', exact: true });
    await add.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('dialog', { name: 'Sign in with an email code', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Event title' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(add).toBeFocused();
    expect(writes).toEqual([]);
  });
test('public Calendar GET/HTML never include stored personal event fields or a guest private read', async ({
  page,
  request,
}) => {
  await sql(
    "INSERT INTO personal_events (id,student_id,title,date,end_date,all_day,notes,location,url,created_at) VALUES ('guest-calendar-canary','private-owner','PRIVATE-CALENDAR-TITLE','2026-07-01','2026-07-31',1,'PRIVATE-CALENDAR-NOTES','PRIVATE-CALENDAR-LOCATION','https://private.example.org','2026-07-01')",
  );
  try {
    const html = await request.get('/calendar?lang=en&year=2026&month=7');
    expect(html.ok()).toBe(true);
    const text = await html.text();
    expect(text).not.toContain('PRIVATE-CALENDAR-');
    expect(text).not.toContain('private.example.org');
    await page.goto('/explore?lang=en');
    const privateReads: string[] = [];
    page.on('request', (request) => {
      if (
        request.url().includes('/_serverFn/') &&
        decodeURIComponent(request.url() + (request.postData() ?? '')).includes(
          'initiatingSessionId',
        )
      )
        privateReads.push(request.url());
    });
    const responses: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/_serverFn/'))
        void response.text().then((text) => responses.push(text));
    });
    await page.getByRole('link', { name: 'Calendar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();
    await expect(page.getByRole('article').first()).toBeVisible();
    expect(responses.join('')).not.toContain('PRIVATE-CALENDAR-');
    expect(privateReads).toEqual([]);
    expect(await page.content()).not.toContain('PRIVATE-CALENDAR-');
    expect(
      await page.evaluate(() =>
        [...Object.values(localStorage), ...Object.values(sessionStorage)].join(''),
      ),
    ).not.toContain('PRIVATE-CALENDAR-');
    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toHaveCount(0);
  } finally {
    await sql("DELETE FROM personal_events WHERE id = 'guest-calendar-canary'");
  }
});
