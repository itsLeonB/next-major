import { chooseOption } from './helpers/select';
import { expect, type Page, type Request } from '@playwright/test';
import { test, signInStudent, signOutStudent as signOut } from './fixtures/clerk-mock/fixtures';

const tasks = (page: Page) => page.getByRole('region', { name: /^My personal tasks\b/ });
const write = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"taskId"'));
const checkbox = (page: Page) =>
  tasks(page).getByRole('checkbox', { name: 'Complete task: Focus task', exact: true });
async function add(page: Page, linked = false) {
  await tasks(page).getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByRole('textbox', { name: 'Task title' }).fill('Focus task');
  if (linked)
    await chooseOption(
      page.getByRole('combobox', { name: 'Link to a plan · optional', exact: true }),
      'Japanese Government (MEXT) Scholarship',
    );
  const refreshed = page.waitForResponse(
    async (response) =>
      response.request().method() === 'GET' &&
      response.url().includes('/_serverFn/') &&
      response.ok() &&
      (await response.text()).includes('Focus task'),
  );
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  return (await refreshed).url();
}
async function holdCompletion(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reached!: () => void;
  const started = new Promise<void>((resolve) => {
    reached = resolve;
  });
  await page.route('**/_serverFn/**', async (route) => {
    if (
      !write(route.request()) ||
      !route.request().postData()?.includes('"completed"') ||
      route.request().postData()?.includes('"fields"')
    )
      return route.continue();
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    expect((await response.body()).length).toBeGreaterThan(0);
    reached();
    await gate;
    await route.fulfill({ response });
    const received = (await route.request().response())!;
    expect(received.status()).toBe(200);
    expect(await received.finished()).toBeNull();
  });
  return { release, started };
}

// The removed row and the retained row need different focus targets after React commits.
test('completion and reopening return focus only after filtered checkbox removal', async ({
  page,
  studentA,
}) => {
  await signInStudent(page, studentA, 'en', '/plans?lang=en');
  const readURL = await add(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reached!: () => void;
  const refreshing = new Promise<void>((resolve) => {
    reached = resolve;
  });
  await page.route(readURL, async (route) => {
    reached();
    await gate;
    await route.continue();
    const response = (await route.request().response())!;
    expect(response.status()).toBe(200);
    expect(await response.finished()).toBeNull();
    expect((await response.body()).length).toBeGreaterThan(0);
  });
  try {
    await checkbox(page).focus();
    await page.keyboard.press('Space');
    await refreshing;
    await expect(checkbox(page)).toBeAttached();
    await expect(checkbox(page)).not.toBeChecked();
    release();
    await expect(checkbox(page)).toHaveCount(0);
    await expect(tasks(page).getByRole('button', { name: 'To do', exact: true })).toBeFocused();
    await page.unroute(readURL);
    await tasks(page).getByRole('button', { name: 'Completed', exact: true }).click();
    await checkbox(page).focus();
    await page.keyboard.press('Space');
    await expect(checkbox(page)).toHaveCount(0);
    await expect(tasks(page).getByRole('button', { name: 'Completed', exact: true })).toBeFocused();
  } finally {
    release();
    await page.unrouteAll({ behavior: 'wait' });
  }
});

test('retained checkbox clears stale focus without taking later user-selected focus', async ({
  page,
  studentA,
}) => {
  await signInStudent(page, studentA, 'en', '/plans?lang=en');
  await add(page);
  await tasks(page).getByRole('button', { name: 'All', exact: true }).click();
  await checkbox(page).focus();
  await page.keyboard.press('Space');
  await expect(checkbox(page)).toBeChecked();
  await expect(checkbox(page)).toBeEnabled();
  await expect(checkbox(page)).toBeFocused();
  await checkbox(page).blur();
  // Programmatic activation leaves focus on body, exposing a stale completion target.
  await tasks(page).getByRole('button', { name: 'To do', exact: true }).dispatchEvent('click');
  await expect(checkbox(page)).toHaveCount(0);
  await expect(page.locator('body')).toBeFocused();
  await tasks(page).getByRole('button', { name: 'All', exact: true }).click();
  const held = await holdCompletion(page);
  try {
    await checkbox(page).click();
    await held.started;
    const selected = page.getByRole('button', { name: 'Account menu', exact: true });
    await selected.focus();
    held.release();
    await expect(checkbox(page)).not.toBeChecked();
    await expect(checkbox(page)).toBeEnabled();
    await expect(selected).toBeFocused();
  } finally {
    held.release();
    await page.unrouteAll({ behavior: 'wait' });
  }
});

test('a removed checkbox does not take focus from the user', async ({ page, studentA }) => {
  await signInStudent(page, studentA, 'en', '/plans?lang=en');
  await add(page);
  const held = await holdCompletion(page);
  try {
    await checkbox(page).click();
    await held.started;
    const selected = page.getByRole('button', { name: 'Account menu', exact: true });
    await selected.focus();
    held.release();
    await expect(checkbox(page)).toHaveCount(0);
    await expect(selected).toBeFocused();
  } finally {
    held.release();
    await page.unrouteAll({ behavior: 'wait' });
  }
});

test('linked task removed by another tab uses Add task when there is no filter', async ({
  page,
  context,
  studentA,
}) => {
  await signInStudent(page, studentA, 'en', '/explore?lang=en&q=MEXT');
  await page
    .getByRole('button', { name: 'Save Japanese Government (MEXT) Scholarship', exact: true })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.goto('/plans?lang=en');
  const readURL = await add(page, true);
  await page.getByRole('article').getByRole('link', { name: 'Open plan', exact: true }).click();
  const linked = page.getByRole('dialog').getByRole('region', { name: /^My personal tasks\b/ });
  const held = await holdCompletion(page);
  let releaseRead!: () => void;
  const reads = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  await page.route(readURL, async (route) => {
    await reads;
    await route.continue();
  });
  const other = await context.newPage();
  try {
    await linked.getByRole('checkbox').click();
    await held.started;
    await other.goto('/plans?lang=en');
    await tasks(other).getByRole('button', { name: 'All', exact: true }).click();
    await tasks(other)
      .getByRole('button', { name: 'Delete task: Focus task', exact: true })
      .click();
    await other.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(other.getByRole('dialog')).toHaveCount(0);
    await page.bringToFront();
    await linked.getByRole('checkbox').focus();
    // A newer refresh can cancel the read started when the dialog opened.
    const refreshed = page.waitForResponse(
      (response) => response.url() === readURL && response.request().method() === 'GET',
    );
    held.release();
    releaseRead();
    const response = await refreshed;
    expect(response.status()).toBe(200);
    expect(await response.finished()).toBeNull();
    expect((await response.body()).length).toBeGreaterThan(0);
    await expect(linked.getByRole('checkbox')).toHaveCount(0);
    await expect(linked.getByRole('button', { name: 'Add task', exact: true })).toBeFocused();
  } finally {
    held.release();
    releaseRead();
    await page.unrouteAll({ behavior: 'wait' });
    await other.close();
  }
});

for (const change of ['sign-out', 'account-change'] as const)
  test(`late completion cannot move focus after ${change}`, async ({
    page,
    studentA,
    studentB,
  }) => {
    await signInStudent(page, studentA, 'en', '/plans?lang=en');
    await add(page);
    const held = await holdCompletion(page);
    const origin = await page.evaluate(() => performance.timeOrigin);
    try {
      await checkbox(page).click();
      await held.started;
      await signOut(page);
      if (change === 'account-change') await signInStudent(page, studentB);
      const selected = page.getByRole('button', {
        name: change === 'sign-out' ? 'Get started' : 'Account menu',
        exact: true,
      });
      await selected.focus();
      const completed = page.waitForResponse((response) => write(response.request()));
      held.release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(selected).toBeFocused();
      await expect(page.getByRole('main')).not.toContainText('Focus task');
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(origin);
      await page.unrouteAll({ behavior: 'wait' });
      if (change === 'account-change') await signOut(page);
      await signInStudent(page, studentA, 'en', '/plans?lang=en');
      await tasks(page).getByRole('button', { name: 'Completed', exact: true }).click();
      await expect(checkbox(page)).toBeChecked();
    } finally {
      held.release();
      await page.unrouteAll({ behavior: 'wait' });
    }
  });

test('failed refresh clears pending focus and later recovery does not steal focus', async ({
  page,
  studentA,
}) => {
  await signInStudent(page, studentA, 'en', '/plans?lang=en');
  const readURL = await add(page);
  await page.route(readURL, (route) => route.abort('failed'));
  await checkbox(page).click();
  await expect(tasks(page).getByRole('alert')).toContainText(
    'Could not refresh. Showing the last confirmed data.',
  );
  await expect(checkbox(page)).not.toBeChecked();
  await expect(checkbox(page)).toBeEnabled();
  await page.unroute(readURL);
  // Visibility is a browser query-refetch boundary; no app internals or fake auth.
  await checkbox(page).blur();
  const refreshed = page.waitForResponse(
    (response) => response.url() === readURL && response.request().method() === 'GET',
  );
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true })),
  );
  const response = await refreshed;
  expect(response.ok()).toBe(true);
  expect(await response.finished()).toBeNull();
  await expect(checkbox(page)).toHaveCount(0);
  await expect(page.locator('body')).toBeFocused();
  await page.reload();
  await tasks(page).getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(checkbox(page)).toBeChecked();
});
