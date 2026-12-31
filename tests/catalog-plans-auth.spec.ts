import { chooseOption } from './helpers/select';
import { expect } from '@playwright/test';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { test, signInStudent, signOutStudent, sql } from './fixtures/clerk-mock/fixtures';

test.use({ trace: 'off' });
test('a Student refines an Oxford Plan, chooses a Round and saves funding separately', async ({
  page,
  studentA,
  studentB,
}) => {
  await signInStudent(page, studentA, 'en', '/explore?q=University%20of%20Oxford');
  const saving = page.waitForRequest(
    (req) => req.method() === 'POST' && Boolean(req.postData()?.includes('oxford-university')),
  );
  await page.getByRole('button', { name: 'Save University of Oxford', exact: true }).click();
  const save = await saving;
  const stale = decodeServerFnRequest(save.postData()!);
  expect(stale.data.kind).toBe('university');
  stale.data.kind = 'admission';
  const rejected = await page.request.post(save.url(), {
    data: await encodeServerFnRequest(stale),
    headers: save.headers(),
  });
  expect(rejected.status()).toBe(404);
  await page.getByRole('button', { name: 'Open plan University of Oxford', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const notes = dialog.getByRole('textbox', { name: 'Notes to yourself' });
  await notes.fill('Private Oxford notes');
  await dialog.getByRole('button', { name: 'Save notes' }).click();
  await expect(dialog.getByRole('button', { name: 'Save notes' })).toBeDisabled();
  await chooseOption(dialog.getByLabel('Admission opportunity'), 'Oxford graduate admissions');
  await dialog.getByRole('button', { name: 'Change to admission' }).click();
  await expect(dialog.getByRole('heading', { name: 'Oxford graduate admissions' })).toBeVisible();
  const round = dialog.getByLabel('Application round');
  await chooseOption(round, 'Sample 2024 admission');
  const target = page.waitForRequest(
    (req) => req.method() === 'POST' && Boolean(req.postData()?.includes('roundId')),
  );
  await dialog.getByRole('button', { name: 'Save round' }).click();
  await expect(dialog.getByText('Round: Sample 2024 admission', { exact: true })).toBeVisible();
  const request = await target;
  const body = decodeServerFnRequest(request.postData()!);
  body.data.roundId = 'missing';
  const invalid = await page.request.post(request.url(), {
    data: await encodeServerFnRequest(body),
    headers: request.headers(),
  });
  expect(invalid.status()).toBe(404);
  await sql(`UPDATE plans SET archived=1 WHERE id='${body.data.planId}'`);
  body.data.roundId = undefined;
  const archived = await page.request.post(request.url(), {
    data: await encodeServerFnRequest(body),
    headers: request.headers(),
  });
  expect(archived.status()).toBe(404);
  await page.reload();
  await expect(dialog.getByText('Round: Sample 2024 admission', { exact: true })).toBeVisible();
  await expect(round).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(notes).toHaveValue('Private Oxford notes');
  await expect(round).toHaveText('Sample 2024 admission');
  await page.goto('/explore?q=Clarendon&likely=true');
  await page.getByRole('button', { name: 'Save Clarendon Scholarships', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Open plan Clarendon Scholarships' }),
  ).toBeVisible();
  await page.goto('/plans');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'Oxford graduate admissions' })).toBeVisible();
  await signOutStudent(page);
  await signInStudent(page, studentB, 'en', '/plans');
  await expect(page.getByText('No saved plans yet.')).toBeVisible();
});

for (const archived of [false, true])
  test(`a replacement cannot open or restore a ${archived ? 'previously archived' : 'current'} Plan`, async ({
    page,
    studentA,
  }) => {
    const snapshot = {
      id: 'oxford-graduate',
      kind: 'university',
      name: 'Former University',
      provider: 'Original provider',
      summary: 'Saved summary',
      country: 'uk',
      countryName: 'United Kingdom',
      url: 'https://example.org/',
      levels: [],
    };
    await sql(`INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at, archived)
    VALUES ('${crypto.randomUUID()}', 'user_mockA', '${snapshot.id}', '${JSON.stringify(snapshot)}', '/assets/brand.svg', '2025-01-01', ${Number(archived)})`);
    await signInStudent(page, studentA, 'en', '/explore?q=Oxford');
    const save = page.getByRole('button', { name: 'Save Oxford graduate admissions', exact: true });
    const rejected = () =>
      page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' &&
          Boolean(response.request().postData()?.includes('oxford-graduate')),
      );
    const single = rejected();
    await save.click();
    expect((await single).status()).toBe(404);
    await expect(page.getByText('Not saved.', { exact: false })).toBeVisible();
    await expect(save).toBeVisible();
    await page
      .getByRole('checkbox', { name: 'Compare Oxford graduate admissions', exact: true })
      .check();
    await page.getByRole('checkbox', { name: 'Compare University of Oxford', exact: true }).check();
    await page.getByRole('button', { name: 'Compare (2)' }).click();
    const comparison = rejected();
    await page.getByRole('button', { name: 'Save choices & continue' }).click();
    expect((await comparison).status()).toBe(404);
    await expect(page.getByText('Choices not saved.', { exact: false })).toBeVisible();
  });

test('a Student sees current details for a saved ID and the saved snapshot for a retired ID', async ({
  page,
  studentA,
}) => {
  // Start with private snapshots from an earlier deployment, not a second public Catalog.
  for (const id of ['oxford-graduate', 'retired-admission']) {
    const snapshot = {
      id,
      kind: 'admission',
      name: 'Saved ' + id,
      provider: 'Original provider',
      summary: 'Saved summary',
      country: 'uk',
      countryName: 'United Kingdom',
      url: 'https://example.org/',
      levels: [],
    };
    await sql(`INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at, notes)
      VALUES ('${crypto.randomUUID()}', 'user_mockA', '${id}', '${JSON.stringify(snapshot)}', '/assets/brand.svg', '2025-01-01', 'Keep my work')`);
  }
  await signInStudent(page, studentA, 'en', '/plans');
  await expect(page.getByRole('link', { name: 'Oxford graduate admissions' })).toBeVisible();
  await page.getByRole('link', { name: 'Saved retired-admission' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('No longer in the Catalog');
  await expect(dialog).toContainText('Saved summary');
  await expect(dialog.getByRole('textbox', { name: 'Notes to yourself' })).toHaveValue(
    'Keep my work',
  );
});
