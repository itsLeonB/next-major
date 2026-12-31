import { chooseOption } from './helpers/select';
import { setMotionCookie } from './fixtures/motion';
import type { Page, Request } from '@playwright/test';
import { expect } from '@playwright/test';
import { watchListMove } from './fixtures/list-motion';
import { test, signInStudent, signOutStudent as signOut } from './fixtures/clerk-mock/fixtures';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const isTaskWrite = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"taskId"'));

test.use({ trace: 'off' });
test.describe('tasks: mock Clerk and isolated local D1', () => {
  async function login(page: Page, student: string, lang = 'en', navigate = true) {
    await signInStudent(page, student, lang, navigate ? '/plans?lang=' + lang : undefined);
    if (!navigate) await page.getByRole('link', { name: 'Plans', exact: true }).click();
    await expect(page.getByRole('region', { name: /My personal tasks/ })).toBeVisible();
  }
  test('a closed chooser task save refreshes the list without closing a newer chooser draft', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await page.getByRole('button', { name: 'Add plan', exact: true }).click();
    const chooser = page.getByRole('dialog', {
      name: 'Where would you like to start?',
      exact: true,
    });
    await chooser.getByRole('button', { name: /Create a personal task/ }).click();
    await page
      .getByRole('textbox', { name: 'Task title *', exact: true })
      .fill('First chooser task');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const intercepted = new Promise<void>((resolve) => {
      reached = resolve;
    });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isTaskWrite(route.request())) return route.continue();
      reached();
      await gate;
      await route.continue();
    });
    try {
      await page.getByRole('button', { name: 'Save task', exact: true }).click();
      await intercepted;
      await page
        .getByRole('dialog')
        .last()
        .getByRole('button', { name: 'Cancel', exact: true })
        .click();
      await chooser.getByRole('button', { name: /Create a personal task/ }).click();
      await page
        .getByRole('textbox', { name: 'Task title *', exact: true })
        .fill('New unsaved chooser draft');
      const completed = page.waitForResponse((response) => isTaskWrite(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(page.getByRole('textbox', { name: 'Task title *', exact: true })).toHaveValue(
        'New unsaved chooser draft',
      );
      await page
        .getByRole('dialog')
        .last()
        .getByRole('button', { name: 'Cancel', exact: true })
        .click();
      await chooser.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(page.getByRole('region', { name: /My personal tasks/ })).toContainText(
        'First chooser task',
      );
    } finally {
      release();
      await page.unroute('**/_serverFn/**');
    }
  });

  const section = (page: Page) => page.getByRole('region', { name: /My personal tasks/ });
  async function add(
    page: Page,
    title: string,
    { date = '', linked = false, lang: _lang = 'en', notes = '' } = {},
  ) {
    await section(page).getByRole('button', { name: 'Add task', exact: true }).click();
    const dialog = page.getByRole('dialog').last();
    await dialog.getByRole('textbox', { name: 'Task title' }).fill(title);
    await dialog.getByLabel('Due date · optional', { exact: true }).fill(date);
    await dialog.getByRole('textbox', { name: 'Notes · optional', exact: true }).fill(notes);
    if (linked) await chooseOption(dialog.getByRole('combobox'), 'Chevening Scholarship');
    await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  async function savePlan(page: Page, lang = 'en') {
    await page.goto('/explore?lang=' + lang);
    await page
      .getByRole('button', { name: 'Save ' + 'Chevening Scholarship', exact: true })
      .click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.getByRole('link', { name: 'Plans', exact: true }).click();
  }

  test('Escape closes the plan picker without closing the task editor', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await section(page).getByRole('button', { name: 'Add task', exact: true }).click();
    const editor = page.getByRole('dialog').last();
    const picker = editor.getByRole('combobox', { name: 'Link to a plan · optional', exact: true });
    await picker.focus();
    await picker.press('ArrowDown');
    await expect(
      page.getByRole('option', { name: 'Not linked to a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(editor).toBeVisible();
    await expect(picker).toBeFocused();
    await expect(picker).toHaveAttribute('aria-expanded', 'false');
  });

  for (const lang of ['en'] as const)
    for (const width of [390, 1440]) {
      test(`CRUD, filters, linked location, keyboard ${width}-${lang}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA!, lang);
        await savePlan(page, lang);
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        await add(page, 'Book my IELTS test', {
          date: '2026-07-15',
          linked: true,
          notes: 'Confirm language requirements.',
          lang,
        });
        await add(page, 'Ask for a reference', { lang });
        await add(page, 'Research living costs', { date: '2026-06-01', lang });
        const tasks = section(page);
        const complete = tasks.getByRole('checkbox', {
          name: 'Complete task: ' + 'Research living costs',
          exact: true,
        });
        await complete.focus();
        await page.keyboard.press('Space');
        await expect(tasks.getByRole('status')).toHaveText('Task complete.');
        await expect(complete).toHaveCount(0);
        await expect(tasks.getByRole('button', { name: 'To do', exact: true })).toBeFocused();
        await page.reload();
        await expect(tasks.getByRole('checkbox')).toHaveCount(2);
        await page.evaluate(() => document.fonts.ready);
        await tasks.evaluate((element) =>
          element.scrollIntoView({ block: 'center', behavior: 'instant' }),
        );
        const top = page.getByRole('button', { name: 'Back to top', exact: true });
        await expect(top).toBeVisible();
        await top.press('Enter');
        await expect(page.getByRole('main')).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await expect(top).toBeHidden();
        await tasks.evaluate((element) =>
          element.scrollIntoView({ block: 'center', behavior: 'instant' }),
        );

        for (const name of ['Completed', 'All']) {
          const button = tasks.getByRole('button', { name, exact: true });
          await button.focus();
          await page.keyboard.press('Space');
          await expect(button).toBeFocused();
        }
        const edit = tasks.getByRole('button', {
          name: 'Edit task: ' + 'Book my IELTS test',
          exact: true,
        });
        await edit.click();
        const dialog = page.getByRole('dialog');

        await page.keyboard.press('Escape');
        await expect(edit).toBeFocused();
        const scholarship = page.getByRole('link', { name: 'Chevening Scholarship', exact: true });
        await scholarship.click();
        const linked = page.getByRole('dialog').getByRole('region', { name: /My personal tasks/ });
        await expect(linked.getByRole('checkbox')).toHaveCount(1);

        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Done for now', exact: true })
          .click();
        await expect(scholarship).toBeFocused();
        await tasks.getByRole('button', { name: 'All', exact: true }).click();
        const done = tasks.getByRole('checkbox', {
          name: 'Complete task: ' + 'Research living costs',
          exact: true,
        });
        await done.click();
        await expect(done).toBeEnabled();
        await expect(done).not.toBeChecked();
        await expect(done).toBeFocused();
        await edit.click();
        await dialog.getByRole('textbox', { name: 'Task title' }).fill('Edited task');
        await dialog
          .getByRole('textbox', { name: 'Notes · optional', exact: true })
          .fill('New note 日本語 <b>literal</b>');
        await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
        await expect(dialog).toHaveCount(0);
        await page.reload();
        await tasks
          .getByRole('button', { name: 'Edit task: ' + 'Edited task', exact: true })
          .click();
        await expect(
          dialog.getByRole('textbox', { name: 'Notes · optional', exact: true }),
        ).toHaveValue('New note 日本語 <b>literal</b>');
        await page.keyboard.press('Escape');
        await tasks
          .getByRole('button', { name: 'Delete task: ' + 'Edited task', exact: true })
          .click();
        await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
        await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(tasks.getByRole('button', { name: 'Add task', exact: true })).toBeFocused();
        await page.reload();
        await expect(tasks).not.toContainText('Edited task');
        await tasks.getByRole('button', { name: 'Completed', exact: true }).click();
        await add(page, 'Created from Completed', { lang });
        await expect(tasks.getByRole('button', { name: 'To do', exact: true })).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await expect(
          tasks.getByRole('checkbox', {
            name: 'Complete task: ' + 'Created from Completed',
            exact: true,
          }),
        ).toBeVisible();
        await expect(page.getByRole('button', { name: /0 XP/ })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });
    }

  test('invalid input and failed create/edit/delete keep drafts and confirmed rows; reconnect never replays', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await add(page, 'Keep this task', { notes: 'Saved note' });
    await section(page)
      .getByRole('button', { name: 'Edit task: Keep this task', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    const title = dialog.getByRole('textbox', { name: 'Task title' });
    await title.fill('   ');
    await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Check the task title');
    await title.fill('Unsaved task');
    const notes = dialog.getByRole('textbox', { name: 'Notes · optional', exact: true });
    await notes.fill('Keep my unsaved note');
    let writes = 0;
    await page.route('**/_serverFn/**', (route) => {
      if (!isTaskWrite(route.request())) return route.continue();
      writes++;
      return route.abort('failed');
    });
    await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Not saved.');
    await expect(title).toHaveValue('Unsaved task');
    await expect(notes).toHaveValue('Keep my unsaved note');
    await context.setOffline(true);
    await context.setOffline(false);
    expect(writes).toBe(1);
    await page.keyboard.press('Escape');
    await expect(section(page)).toContainText('Keep this task');
    await section(page)
      .getByRole('button', { name: 'Delete task: Keep this task', exact: true })
      .click();
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Not removed.');
    await page.keyboard.press('Escape');
    await section(page).getByRole('button', { name: 'Add task', exact: true }).click();
    await title.fill('Failed create');
    await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Not saved.');
    await expect(title).toHaveValue('Failed create');
    await page.reload();
    await expect(section(page).getByRole('checkbox')).toHaveCount(1);
    expect(writes).toBe(3);
  });

  test('a confirmed late save refreshes the same task without closing, refiltering or focusing its newer editor', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await add(page, 'Existing task', { notes: 'Original confirmed note' });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const intercepted = new Promise<void>((resolve) => {
      reached = resolve;
    });
    let held = false;
    await page.route('**/_serverFn/**', async (route) => {
      if (!isTaskWrite(route.request()) || held) return route.continue();
      held = true;
      const response = await route.fetch();
      reached();
      await gate;
      await route.fulfill({ response });
    });
    try {
      const tasks = page.getByRole('region', { name: /^My personal tasks\b/, includeHidden: true });
      const edit = tasks.getByRole('button', {
        name: 'Edit task: Existing task',
        exact: true,
        includeHidden: true,
      });
      await edit.click();
      const notes = page.getByRole('textbox', { name: 'Notes · optional', exact: true });
      await notes.fill('First confirmed note');
      await page.getByRole('textbox', { name: 'Task title' }).fill('Confirmed task');
      await page.getByRole('button', { name: 'Save task', exact: true }).click();
      await intercepted;
      await page.keyboard.press('Escape');
      const all = tasks.getByRole('button', { name: 'All', exact: true, includeHidden: true });
      await all.click();
      await edit.click();
      await expect(notes).toHaveValue('Original confirmed note');
      await notes.fill('Newer unsaved draft');
      await notes.focus();
      const completed = page.waitForResponse((response) => isTaskWrite(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(
        tasks.getByRole('checkbox', {
          name: 'Complete task: Confirmed task',
          exact: true,
          includeHidden: true,
        }),
      ).toBeVisible();
      await expect(notes).toHaveValue('Newer unsaved draft');
      await expect(notes).toBeFocused();
      await expect(all).toHaveAttribute('aria-pressed', 'true');
      await expect(tasks.getByRole('status', { includeHidden: true })).toHaveText('');
      await page.keyboard.press('Escape');
      await section(page)
        .getByRole('button', { name: 'Edit task: Confirmed task', exact: true })
        .click();
      await expect(notes).toHaveValue('First confirmed note');
      await page.keyboard.press('Escape');
      await page.reload();
      await expect(section(page).getByRole('checkbox')).toHaveCount(1);
    } finally {
      release();
    }
  });

  test('stale task edits keep the draft and stale deletes preserve the newer task', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA);
    await add(page, 'Concurrent task', { notes: 'Original note' });
    const other = await context.newPage();
    try {
      await other.goto('/plans?lang=en');
      await section(page)
        .getByRole('button', { name: 'Edit task: Concurrent task', exact: true })
        .click();
      await page
        .getByRole('textbox', { name: 'Notes · optional', exact: true })
        .fill('Older unsaved draft');
      await section(other)
        .getByRole('button', { name: 'Edit task: Concurrent task', exact: true })
        .click();
      await other
        .getByRole('textbox', { name: 'Notes · optional', exact: true })
        .fill('Newer confirmed note');
      await other.getByRole('button', { name: 'Save task', exact: true }).click();
      await expect(other.getByRole('dialog')).toHaveCount(0);
      await page.getByRole('button', { name: 'Save task', exact: true }).click();
      await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
        'Task changed. Your draft is still here.',
      );
      await expect(
        page.getByRole('textbox', { name: 'Notes · optional', exact: true }),
      ).toHaveValue('Older unsaved draft');
      await page.keyboard.press('Escape');
      await section(page)
        .getByRole('button', { name: 'Edit task: Concurrent task', exact: true })
        .click();
      await expect(
        page.getByRole('textbox', { name: 'Notes · optional', exact: true }),
      ).toHaveValue('Newer confirmed note');
      await page.keyboard.press('Escape');
      await section(page)
        .getByRole('button', { name: 'Delete task: Concurrent task', exact: true })
        .click();
      await section(other)
        .getByRole('button', { name: 'Edit task: Concurrent task', exact: true })
        .click();
      await other.getByRole('textbox', { name: 'Task title' }).fill('Newer task title');
      await other.getByRole('button', { name: 'Save task', exact: true }).click();
      await expect(other.getByRole('dialog')).toHaveCount(0);
      await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
        'Task changed. Reopen it before removing.',
      );
      await page.keyboard.press('Escape');
      await page.reload();
      await expect(
        section(page).getByRole('checkbox', {
          name: 'Complete task: Newer task title',
          exact: true,
        }),
      ).toBeVisible();
    } finally {
      await other.close();
    }
  });

  test('a failed task save can retry the same draft without duplicate records', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await section(page).getByRole('button', { name: 'Add task', exact: true }).click();
    await page.getByRole('textbox', { name: 'Task title' }).fill('Retry my task');
    await page.route('**/_serverFn/**', (route) =>
      isTaskWrite(route.request()) ? route.abort('failed') : route.continue(),
    );
    await page.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
      'Your draft is still here.',
    );
    await expect(page.getByRole('textbox', { name: 'Task title' })).toHaveValue('Retry my task');
    await page.unrouteAll({ behavior: 'wait' });
    await page.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.reload();
    await expect(section(page).getByRole('checkbox')).toHaveCount(1);
    await expect(section(page)).toContainText('Retry my task');
  });

  test('expired Clerk session blocks task writes and removes private task controls', async ({
    page,
    studentA,
    accounts,
  }) => {
    await login(page, studentA);
    const captured = page.waitForRequest(isTaskWrite);
    await add(page, 'Expiry private task');
    const request = await captured;
    await accounts.revokeSession(
      String(decodeServerFnRequest(request.postData()!).data.initiatingSessionId),
    );
    const replay = () =>
      page.request.post(request.url(), {
        data: request.postData()!,
        headers: {
          'content-type': 'application/json',
          'x-tsr-serverfn': 'true',
          origin: new URL(page.url()).origin,
        },
      });
    expect((await replay()).status()).toBe(401);
    const rejected = await replay();
    expect((await readServerFnError(rejected)).message).toBe('Sign in required');
    expect(rejected.headers()['cache-control']).toContain('no-store');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('Expiry private task');
    await expect(page.getByRole('button', { name: 'Add task', exact: true })).toHaveCount(0);
  });

  test('real RPC duplicate creates, invalid fields and cross-Student task/Plan references', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await savePlan(page);
    const written = page.waitForRequest(isTaskWrite);
    const confirmed = page.waitForResponse((response) => isTaskWrite(response.request()));
    await add(page, 'Private A task', { linked: true, notes: 'Private A notes' });
    const requestA = await written;
    const responseA = await confirmed;
    expect(responseA.headers()['cache-control']).toContain('private');
    expect(responseA.headers()['cache-control']).toContain('no-store');
    const original = decodeServerFnRequest<{ taskId: string; fields: Record<string, unknown> }>(
      requestA.postData()!,
    );
    for (const _ of [1, 2]) {
      const repeated = await page.request.post(requestA.url(), {
        data: requestA.postData()!,
        headers: requestA.headers(),
      });
      expect(repeated.ok()).toBe(true);
    }
    await page.reload();
    await expect(section(page).getByRole('checkbox')).toHaveCount(1);
    for (const patch of [
      { title: '' },
      { title: 'a'.repeat(181) },
      { notes: 'a'.repeat(2001) },
      { dueDate: '2027-02-29' },
      { completed: 'true' },
    ]) {
      const body = structuredClone(original);
      body.data.fields = { ...body.data.fields, ...patch };
      const invalid = await page.request.post(requestA.url(), {
        data: await encodeServerFnRequest(body),
        headers: requestA.headers(),
      });
      const error = await readServerFnError(invalid);
      expect(
        error.message.includes('"path"') &&
          error.message.includes('"' + Object.keys(patch)[0] + '"'),
      ).toBe(true);
      expect(invalid.headers()['cache-control']).toContain('private');
      expect(invalid.headers()['cache-control']).toContain('no-store');
    }
    await page.reload();
    await expect(section(page).getByRole('checkbox')).toHaveCount(1);
    await expect(
      section(page).getByRole('checkbox', { name: 'Complete task: Private A task', exact: true }),
    ).not.toBeChecked();
    await section(page)
      .getByRole('button', { name: 'Edit task: Private A task', exact: true })
      .click();
    const retained = page.getByRole('dialog');
    await expect(retained.getByRole('textbox', { name: 'Task title' })).toHaveValue(
      'Private A task',
    );
    await expect(retained.getByLabel('Due date · optional', { exact: true })).toHaveValue('');
    await expect(
      retained.getByRole('textbox', { name: 'Notes · optional', exact: true }),
    ).toHaveValue('Private A notes');
    await expect(retained.getByRole('combobox')).toHaveText('Chevening Scholarship');
    await page.keyboard.press('Escape');
    const other = await browser.newContext();
    try {
      const pageB = await other.newPage();
      await login(pageB, studentB!);
      const bRequest = pageB.waitForRequest(isTaskWrite);
      await add(pageB, 'B task');
      const requestB = await bRequest;
      for (const patch of [
        { taskId: original.data.taskId },
        { fields: { ...original.data.fields, title: 'Foreign link' } },
      ]) {
        const body = decodeServerFnRequest<{ taskId: string; fields: Record<string, unknown> }>(
          requestB.postData()!,
        );
        Object.assign(body.data, patch);
        const foreign = await other.request.post(requestB.url(), {
          data: await encodeServerFnRequest(body),
          headers: requestB.headers(),
        });
        expect(foreign.status()).toBe(404);
        expect(await foreign.text()).not.toContain('Private A');
      }
      await pageB.reload();
      await expect(section(pageB).getByRole('checkbox')).toHaveCount(1);
      await expect(section(pageB)).not.toContainText('Private A');
    } finally {
      await other.close();
    }
  });

  for (const phase of ['before-send', 'after-response'])
    test(`pending A task cannot attach to B: ${phase}`, async ({
      page,
      context,
      studentA,
      studentB,
    }) => {
      await login(page, studentA!);
      const documentOrigin = await page.evaluate(() => performance.timeOrigin);
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let reached!: () => void;
      const intercepted = new Promise<void>((resolve) => {
        reached = resolve;
      });
      let writes = 0;
      await page.route('**/_serverFn/**', async (route) => {
        if (!isTaskWrite(route.request())) return route.continue();
        writes++;
        if (phase === 'after-response') {
          const response = await route.fetch();
          reached();
          await gate;
          await route.fulfill({ response });
        } else {
          reached();
          await gate;
          await route.continue();
        }
      });
      try {
        await section(page).getByRole('button', { name: 'Add task', exact: true }).click();
        await page.getByRole('textbox', { name: 'Task title' }).fill('A late private task');
        await page.getByRole('button', { name: 'Save task', exact: true }).click();
        await intercepted;
        await expect(page.getByRole('button', { name: 'Saving…', exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await signOut(page);
        await login(page, studentB!, 'en', false);
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
        const completed = page.waitForResponse((response) => isTaskWrite(response.request()));
        release();
        const response = await completed;
        expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
        expect(await response.finished()).toBeNull();
        expect((await response.body()).length).toBeGreaterThan(0);
        await expect(
          section(page).getByText('One small task for your next step.', { exact: true }),
        ).toBeVisible();
        await expect(section(page).getByRole('checkbox')).toHaveCount(0);
        await expect(page.getByRole('status').filter({ hasText: 'Task saved.' })).toHaveCount(0);
        await context.setOffline(true);
        await context.setOffline(false);
        await page.reload();
        await expect(
          section(page).getByText('One small task for your next step.', { exact: true }),
        ).toBeVisible();
        await expect(section(page).getByRole('checkbox')).toHaveCount(0);
        expect(writes).toBe(1);
        const stored = await page.evaluate(() =>
          [...Object.values(localStorage), ...Object.values(sessionStorage)].join(''),
        );
        expect(stored).not.toContain('A late private task');
        if (phase === 'after-response') {
          await page.unrouteAll({ behavior: 'wait' });
          await signOut(page);
          await login(page, studentA);
          await expect(
            section(page).getByRole('checkbox', {
              name: 'Complete task: A late private task',
              exact: true,
            }),
          ).toBeVisible();
        }
      } finally {
        release();
      }
    });

  for (const mode of ['on', 'app-off', 'device-off'] as const)
    test(`task filter redraw/list motion and localized feedback: ${mode}`, async ({
      page,
      studentA,
    }) => {
      await page.setViewportSize({ width: 1440, height: 1200 });
      await page.emulateMedia({
        reducedMotion: mode === 'device-off' ? 'reduce' : 'no-preference',
      });
      await login(page, studentA!);
      await add(page, 'Undated task');
      await add(page, 'Dated task', { date: '2028-01-01' });
      await setMotionCookie(page, mode === 'app-off' ? 'off' : 'on');
      await page.goto('/plans?lang=en');
      const tasks = section(page);
      await tasks.getByRole('button', { name: 'All', exact: true }).click();
      const checkbox = tasks.getByRole('checkbox', {
        name: 'Complete task: Dated task',
        exact: true,
      });
      await expect(tasks.locator('[data-task]')).toHaveCount(2);
      const checkMove = await watchListMove(tasks.locator('[data-task]'));
      await checkbox.click();
      await expect(checkbox).toBeChecked();
      await expect(tasks.getByRole('status')).toHaveText('Task complete.');
      await expect(checkbox).toBeFocused();
      await checkMove(mode === 'on');
      await tasks.getByRole('button', { name: 'To do', exact: true }).click();
      await expect(tasks.getByRole('button', { name: 'To do', exact: true })).toBeFocused();
      await expect(tasks.getByRole('checkbox')).toHaveCount(1);
    });
});
