import { setMotionCookie } from './fixtures/motion';
import type { Page, Request } from '@playwright/test';
import { expect } from '@playwright/test';
import { watchListMove } from './fixtures/list-motion';
import { test, signInStudent, signOutStudent as signOut } from './fixtures/clerk-mock/fixtures';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const isWrite = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"eventId"'));
const personal = (page: Page) =>
  page.getByRole('region', { name: /Your personal dates|Jadwal pribadimu/ });
const eventCard = (page: Page, title = 'Education fair') =>
  personal(page).getByRole('article', { name: title, exact: true });
const headers = (page: Page) => ({
  'content-type': 'application/json',
  'x-tsr-serverfn': 'true',
  origin: new URL(page.url()).origin,
});
test.use({ trace: 'off' });
test.describe('private Calendar: mock Clerk sessions and local D1', () => {
  async function login(page: Page, student: string, lang = 'en', navigate = true) {
    await signInStudent(
      page,
      student,
      lang,
      navigate ? '/calendar?lang=' + lang + '&year=2026&month=7' : undefined,
    );
    await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
    if (!navigate) await page.getByRole('link', { name: 'Calendar', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toBeVisible();
  }
  async function savePlan(page: Page, lang = 'en') {
    await page.goto('/explore?q=MEXT&lang=' + lang);
    await page
      .getByRole('button', {
        name: 'Save ' + 'Japanese Government (MEXT) Scholarship',
        exact: true,
      })
      .click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.goto('/plans?lang=' + lang);
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    const plan = page.getByRole('dialog', {
      name: 'Japanese Government (MEXT) Scholarship',
      exact: true,
    });
    const target = plan
      .getByLabel('Personal preparation target', { exact: true })
      .and(plan.locator('input'));
    await target.fill('2026-07-15');
    await expect(target).toBeEnabled();
    await page.keyboard.press('Escape');
  }
  async function add(
    page: Page,
    title = 'Education fair',
    {
      lang: _lang = 'en',
      linked = false,
      date = '2026-07-14',
      endDate = '2026-07-16',
      location = 'Hall & online',
      notes = 'Bring a CV.',
      url = 'https://example.org/fair',
    } = {},
  ) {
    await personal(page).getByRole('button', { name: 'Add event', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Event title' }).fill(title);
    await dialog.getByLabel('Start date', { exact: false }).fill(date);
    await dialog.getByLabel('End date · optional', { exact: true }).fill(endDate);
    if (linked)
      await dialog
        .getByRole('combobox')
        .selectOption({ label: 'Japanese Government (MEXT) Scholarship' });
    await dialog.getByRole('textbox', { name: 'Location · optional', exact: true }).fill(location);
    await dialog.getByRole('textbox', { name: 'Notes · optional', exact: true }).fill(notes);
    await dialog.getByRole('textbox', { name: 'Event link · optional', exact: true }).fill(url);
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(eventCard(page, title)).toBeVisible();
  }
  for (const lang of ['en'] as const)
    for (const width of [390, 1440])
      test(`combined target/task/events, CRUD/reload, keyboard and current Catalog content ${width}-${lang}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA!, lang);
        await savePlan(page, lang);
        const tasks = page.getByRole('region', { name: /My personal tasks/ });
        await tasks.getByRole('button', { name: 'Add task', exact: true }).click();
        let dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox', { name: 'Task title' }).fill('Book my IELTS test');
        await dialog.getByLabel('Due date · optional', { exact: true }).fill('2026-07-15');
        await dialog
          .getByRole('combobox')
          .selectOption({ label: 'Japanese Government (MEXT) Scholarship' });
        await dialog
          .getByRole('textbox', { name: 'Notes · optional', exact: true })
          .fill('Confirm language requirements.');
        await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
        await expect(dialog).toHaveCount(0);
        await page.goto('/calendar?lang=' + lang + '&year=2026&month=7');
        await add(page, 'Education fair', { lang, linked: true });
        // Freeze only the saved-reference display, not Clerk login or app writes.
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        await page.getByRole('button', { name: 'Show full month', exact: true }).click();
        await expect(personal(page).getByRole('article')).toHaveCount(3);
        // Check source isolation and paint the full month without reusing the selected day's card.
        await page.getByRole('button', { name: 'Official', exact: true }).click();
        await expect(personal(page)).toHaveCount(0);
        await page.getByRole('button', { name: 'All', exact: true }).click();
        await expect(personal(page).getByRole('article')).toHaveCount(3);
        await expect(personal(page)).toContainText('Japanese Government (MEXT) Scholarship');
        await expect(personal(page)).toContainText('Book my IELTS test');
        await page.evaluate(() => document.fonts.ready);
        const card = eventCard(page);
        await expect(card).toContainText('14 Jul 2026 – 16 Jul 2026');
        await expect(card).toContainText('Hall & online');
        await expect(card).toContainText('Bring a CV.');
        await expect(card).toContainText('Added by you · For personal planning');
        await expect(card.getByRole('link', { name: 'Open your link' })).toHaveAttribute(
          'href',
          'https://example.org/fair',
        );
        const edit = card.getByRole('button', { name: 'Edit event', exact: true });
        await page.getByRole('button', { name: 'Personal', exact: true }).click();
        const title = card.getByRole('button', { name: 'Education fair', exact: true });
        await title.click();
        dialog = page.getByRole('dialog');
        const popup = await dialog.boundingBox(),
          note = await dialog.getByLabel('Notes · optional', { exact: true }).boundingBox();
        expect(
          await page.screenshot({
            animations: 'disabled',
            clip: { x: popup!.x, y: popup!.y, width: popup!.width, height: note!.y - popup!.y },
          }),
        ).toMatchSnapshot([
          'current-catalog',
          'personal-calendar',
          `${width}-${lang}-edit-fields.png`,
        ]);
        await page.clock.setSystemTime(new Date());
        await page.keyboard.press('Escape');
        await expect(title).toBeFocused();
        await edit.click();
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(edit).toBeFocused();
        await edit.click();
        await dialog.getByRole('textbox', { name: 'Event title' }).fill('Changed fair');
        await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
        await expect(dialog).toHaveCount(0);
        await page.reload();
        await expect(eventCard(page, 'Changed fair')).toContainText('Bring a CV.');
        await eventCard(page, 'Changed fair')
          .getByRole('button', { name: 'Delete event', exact: true })
          .click();
        await expect(
          page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }),
        ).toBeFocused();
        await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await page.reload();
        await expect(eventCard(page, 'Changed fair')).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });
  test('private Opportunity targets/events and their destination filter stay out of the public Catalog', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await page.goto('/explore?lang=en');
    await page.getByRole('button', { name: 'Add it to My plans', exact: true }).click();
    const form = page.getByRole('form', { name: 'Private opportunity', exact: true });
    await form.locator('[name="name"]').fill('Private Indonesia grant');
    await form.locator('[name="country"]').selectOption('indonesia');
    await form.locator('[name="targetDate"]').fill('2026-07-15');
    await page.getByRole('button', { name: 'Save plan', exact: true }).click();
    await expect(page).toHaveURL(/\/plans\//);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await expect(eventCard(page, 'Private Indonesia grant')).toBeVisible();
    await personal(page).getByRole('button', { name: 'Add event', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Event title' }).fill('Private linked session');
    await dialog.getByRole('combobox').selectOption({ label: 'Private Indonesia grant' });
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Show full month', exact: true }).click();
    await page.getByRole('button', { name: 'Filters', exact: false }).click();
    await page.getByLabel('Destination', { exact: true }).selectOption('indonesia');
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(eventCard(page, 'Private linked session')).toBeVisible();
    await expect(eventCard(page, 'Private Indonesia grant')).toBeVisible();
    await page.goto('/explore?lang=en');
    await page.getByRole('searchbox').fill('Private Indonesia grant');
    await expect(page.getByRole('article')).toHaveCount(0);
  });
  for (const mode of ['event', 'dated-task', 'undated-task', 'completed-task'] as const)
    test(`confirmed Calendar save selects its date and clears filters only for visible dated items: ${mode}`, async ({
      page,
      studentA,
    }) => {
      await login(page, studentA!);
      await savePlan(page);
      const isTask = mode !== 'event';
      if (isTask) {
        // Start on the saved list, not the editor that Plan close navigation will replace.
        await page.goto('/plans?lang=en');
        await page
          .getByRole('region', { name: /^My personal tasks\b/ })
          .getByRole('button', { name: 'Add task', exact: true })
          .click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox', { name: 'Task title' }).fill('Education fair');
        await dialog.getByLabel('Due date · optional', { exact: true }).fill('2026-07-14');
        await dialog
          .getByRole('combobox')
          .selectOption({ label: 'Japanese Government (MEXT) Scholarship' });
        await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
        await expect(dialog).toHaveCount(0);
      } else {
        await page.goto('/calendar?lang=en&year=2026&month=7');
        await add(page, 'Education fair', { linked: true });
      }
      await setMotionCookie(page, 'off');
      await page.goto(
        '/calendar?lang=en&year=2026&month=7&day=2026-07-14&kind=personal&country=japan&saved=true&opportunity=mext&q=',
      );
      const originalURL = page.url();
      await eventCard(page)
        .getByRole('button', { name: isTask ? 'Edit task' : 'Edit event', exact: true })
        .click();
      const dialog = page.getByRole('dialog');
      await dialog
        .getByLabel(isTask ? 'Due date · optional' : 'Start date', { exact: isTask })
        .fill(mode === 'undated-task' ? '' : '2026-08-02');
      if (!isTask)
        await dialog.getByLabel('End date · optional', { exact: true }).fill('2026-08-04');
      if (mode === 'completed-task')
        await dialog.getByRole('checkbox', { name: 'This task is complete', exact: true }).check();
      let release!: () => void, reached!: () => void;
      const gate = new Promise<void>((resolve) => {
          release = resolve;
        }),
        intercepted = new Promise<void>((resolve) => {
          reached = resolve;
        });
      const write = (request: Request) =>
        isTask
          ? request.method() === 'POST' && Boolean(request.postData()?.includes('"taskId"'))
          : isWrite(request);
      await page.route('**/_serverFn/**', async (route) => {
        if (!write(route.request())) return route.continue();
        const response = await route.fetch();
        reached();
        await gate;
        await route.fulfill({ response });
      });
      try {
        await dialog
          .getByRole('button', { name: isTask ? 'Save task' : 'Save event', exact: true })
          .click();
        await intercepted;
        await expect(page).toHaveURL(originalURL);
        await expect(dialog).toBeVisible();
        const complete = page.waitForResponse((response) => write(response.request()));
        release();
        const response = await complete;
        expect(response.status()).toBe(200);
        expect(await response.finished()).toBeNull();
        expect((await response.body()).length).toBeGreaterThan(0);
        await expect(dialog).toHaveCount(0);
        if (mode === 'event' || mode === 'dated-task') {
          await expect(page.getByLabel('Month', { exact: true })).toHaveValue('8');
          await expect(page.getByRole('button', { name: /^2 Aug 2026,/ })).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          await expect(
            page.getByRole('searchbox', { name: 'Search the calendar', exact: true }),
          ).toHaveValue('');
          expect(new URL(page.url()).searchParams.get('opportunity') || '').toBe('');
          await expect(eventCard(page)).toBeVisible();
          await expect(
            personal(page).getByRole('button', { name: 'Add event', exact: true }),
          ).toBeFocused();
          await page.getByRole('button', { name: 'Filters', exact: false }).click();
          await expect(page.getByLabel('Destination', { exact: true })).toHaveValue('');
          await expect(
            page.getByLabel('Saved opportunities only', { exact: true }),
          ).not.toBeChecked();
          await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
          await expect(eventCard(page)).toBeVisible();
          await page.reload();
          await expect(eventCard(page)).toBeVisible();
        } else {
          await expect(page).toHaveURL(originalURL);
          await expect(eventCard(page)).toHaveCount(0);
        }
      } finally {
        release();
      }
    });
  test('validation retains the draft, supports local overnight times, and selected-day ranges include leap day', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await page.goto('/calendar?lang=en&day=2028-02-29');
    await page.getByRole('button', { name: 'Add event on this date', exact: true }).click();
    const dialog = page.getByRole('dialog'),
      title = dialog.getByRole('textbox', { name: 'Event title' });
    await expect(dialog.getByLabel('Start date', { exact: false })).toHaveValue('2028-02-29');
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(title).toBeFocused();
    await title.fill('Overnight study');
    await dialog.getByLabel('End date · optional', { exact: true }).fill('2028-02-28');
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('on or after');
    await dialog.getByLabel('End date · optional', { exact: true }).fill('2028-03-01');
    await dialog.getByLabel('All day', { exact: true }).uncheck();
    await dialog.getByLabel('Start time', { exact: false }).fill('23:00');
    await dialog.getByLabel('End time · optional', { exact: true }).fill('01:30');
    await dialog.getByLabel('Event link · optional', { exact: true }).fill('javascript:alert(1)');
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(title).toHaveValue('Overnight study');
    await expect(dialog.getByRole('alert')).toContainText('http://');
    await dialog.getByLabel('Event link · optional', { exact: true }).fill('https://example.org');
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(eventCard(page, 'Overnight study')).toContainText('23:00 – 01:30');
    await page.goto('/calendar?lang=en&day=2028-03-01');
    await expect(eventCard(page, 'Overnight study')).toBeVisible();
    await page.goto('/calendar?lang=en&day=2028-03-02');
    await expect(eventCard(page, 'Overnight study')).toHaveCount(0);
  });
  test('real event RPC duplicate/conflicts, invalid data, foreign records/Plan links and private headers', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await savePlan(page);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    const sent = page.waitForRequest(isWrite),
      received = page.waitForResponse((response) => isWrite(response.request()));
    await add(page, 'Private A event', { linked: true, notes: 'Private A note' });
    const request = await sent,
      response = await received,
      original = decodeServerFnRequest<{ eventId: string; fields: Record<string, unknown> }>(
        request.postData()!,
      );
    expect(response.headers()['cache-control']).toContain('private');
    expect(response.headers()['cache-control']).toContain('no-store');
    for (const _ of [1, 2])
      expect(
        (
          await page.request.post(request.url(), {
            data: request.postData()!,
            headers: headers(page),
          })
        ).ok(),
      ).toBe(true);
    await page.reload();
    await expect(
      personal(page).getByRole('article', { name: 'Private A event', exact: true }),
    ).toHaveCount(1);
    for (const patch of [
      { title: '' },
      { date: '2027-02-29' },
      { url: 'javascript:alert(1)' },
      { allDay: false, time: '24:00' },
      { notes: 'a'.repeat(2001) },
    ]) {
      const body = structuredClone(original);
      Object.assign(body.data.fields, patch);
      const invalid = await page.request.post(request.url(), {
        data: await encodeServerFnRequest(body),
        headers: headers(page),
      });
      const error = await readServerFnError(invalid);
      expect(
        error.message.includes('"path"') &&
          Object.keys(patch).some((field) => error.message.includes('"' + field + '"')),
      ).toBe(true);
      expect(invalid.headers()['cache-control']).toContain('private');
      expect(invalid.headers()['cache-control']).toContain('no-store');
    }
    await page.reload();
    await expect(eventCard(page, 'Private A event')).toHaveCount(1);
    await eventCard(page, 'Private A event')
      .getByRole('button', { name: 'Edit event', exact: true })
      .click();
    const retained = page.getByRole('dialog');
    await expect(retained.getByRole('textbox', { name: 'Event title' })).toHaveValue(
      'Private A event',
    );
    await expect(retained.getByLabel('Start date', { exact: false })).toHaveValue('2026-07-14');
    await expect(retained.getByLabel('End date · optional', { exact: true })).toHaveValue(
      '2026-07-16',
    );
    await expect(retained.getByLabel('Notes · optional', { exact: true })).toHaveValue(
      'Private A note',
    );
    await expect(retained.getByLabel('Event link · optional', { exact: true })).toHaveValue(
      'https://example.org/fair',
    );
    await expect(retained.getByLabel('All day', { exact: true })).toBeChecked();
    await expect(retained.getByRole('combobox').locator('option:checked')).toHaveText(
      'Japanese Government (MEXT) Scholarship',
    );
    const edited = page.waitForRequest(isWrite);
    await retained.getByRole('button', { name: 'Save event', exact: true }).click();
    const editRequest = await edited;
    await expect(retained).toHaveCount(0);
    await eventCard(page, 'Private A event')
      .getByRole('button', { name: 'Delete event', exact: true })
      .click();
    await page.route('**/_serverFn/**', (route) =>
      isWrite(route.request()) ? route.abort('failed') : route.continue(),
    );
    const removed = page.waitForRequest(isWrite);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
    const deleteRequest = await removed;
    await expect(page.getByRole('alert')).toContainText('Not removed.');
    await page.unroute('**/_serverFn/**');
    await page.keyboard.press('Escape');
    const contextB = await browser.newContext();
    try {
      const pageB = await contextB.newPage();
      await login(pageB, studentB!);
      await expect(personal(pageB)).not.toContainText('Private A');
      const bSent = pageB.waitForRequest(isWrite);
      await add(pageB, 'B event');
      const bRequest = await bSent;
      for (const patch of [
        { eventId: original.data.eventId },
        { fields: { ...original.data.fields, title: 'Foreign link' } },
      ]) {
        const body = decodeServerFnRequest<{ eventId: string; fields: Record<string, unknown> }>(
          bRequest.postData()!,
        );
        Object.assign(body.data, patch);
        const foreign = await contextB.request.post(bRequest.url(), {
          data: await encodeServerFnRequest(body),
          headers: headers(pageB),
        });
        expect(foreign.status()).toBe(404);
        expect(await foreign.text()).not.toContain('Private A');
      }
      const bSession = decodeServerFnRequest(bRequest.postData()!).data.initiatingSessionId;
      for (const foreignRequest of [editRequest, deleteRequest]) {
        const body = decodeServerFnRequest(foreignRequest.postData()!);
        body.data.initiatingSessionId = bSession;
        const denied = await contextB.request.post(foreignRequest.url(), {
          data: await encodeServerFnRequest(body),
          headers: headers(pageB),
        });
        expect(denied.status()).toBe(404);
        expect(denied.headers()['cache-control']).toContain('no-store');
        expect((await readServerFnError(denied)).message).toBe('Event or linked Plan unavailable');
      }
      const html = await contextB.request.get('/calendar?lang=en');
      expect(html.headers()['cache-control']).toContain('private');
      expect(html.headers()['cache-control']).toContain('no-store');
      expect(await html.text()).not.toContain('Private A');
      await pageB.reload();
      await expect(eventCard(pageB, 'B event')).toBeVisible();
      await expect(personal(pageB)).not.toContainText('Private A');
    } finally {
      await contextB.close();
    }
    await page.reload();
    await expect(eventCard(page, 'Private A event')).toBeVisible();
    await eventCard(page, 'Private A event')
      .getByRole('button', { name: 'Edit event', exact: true })
      .click();
    await expect(retained.getByLabel('Notes · optional', { exact: true })).toHaveValue(
      'Private A note',
    );
  });
  test('failed saves keep drafts; reversed edits and stale removal cannot replace newer data', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await add(page);
    await eventCard(page).getByRole('button', { name: 'Edit event', exact: true }).click();
    const dialog = page.getByRole('dialog'),
      notes = dialog.getByLabel('Notes · optional', { exact: true });
    const originalURL = page.url();
    await notes.fill('Retain failed draft');
    await dialog.getByLabel('Start date', { exact: false }).fill('2026-08-02');
    await dialog.getByLabel('End date · optional', { exact: true }).fill('2026-08-04');
    await page.route('**/_serverFn/**', (route) =>
      isWrite(route.request()) ? route.abort('failed') : route.continue(),
    );
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Not saved');
    await expect(notes).toHaveValue('Retain failed draft');
    await expect(page).toHaveURL(originalURL);
    await page.unroute('**/_serverFn/**');
    const sent = page.waitForRequest(isWrite);
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    const request = await sent;
    await expect(dialog).toHaveCount(0);
    const older = decodeServerFnRequest<{ eventId: string; fields: Record<string, unknown> }>(
      request.postData()!,
    );
    older.data.fields.notes = 'Older edit';
    const conflict = await page.request.post(request.url(), {
      data: await encodeServerFnRequest(older),
      headers: headers(page),
    });
    expect(conflict.ok()).toBe(true);
    expect(await conflict.text()).toContain('conflict');
    await page.reload();
    await eventCard(page).getByRole('button', { name: 'Edit event', exact: true }).click();
    await expect(notes).toHaveValue('Retain failed draft');
  });
  test('failed deletion keeps the event and focus; retry removes only that event', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await add(page);
    await add(page, 'Keep this event');
    await page.getByRole('button', { name: 'Show full month', exact: true }).click();
    await eventCard(page).getByRole('button', { name: 'Delete event', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Delete this event?', exact: true });
    const remove = dialog.getByRole('button', { name: 'Delete', exact: true });
    await page.route('**/_serverFn/**', (route) =>
      isWrite(route.request()) ? route.abort('failed') : route.continue(),
    );
    await remove.click();
    await expect(dialog.getByRole('alert')).toContainText('Not removed.');
    await expect(remove).toBeFocused();
    await expect(remove).toBeEnabled();
    await expect(
      page
        .getByRole('article', { name: 'Education fair', exact: true, includeHidden: true })
        .getByText('Bring a CV.', { exact: true }),
    ).toBeAttached();
    await page.unroute('**/_serverFn/**');
    await remove.click();
    await expect(dialog).toHaveCount(0);
    await expect(eventCard(page, 'Keep this event')).toBeVisible();
    await expect(eventCard(page)).toHaveCount(0);
    await page.reload();
    await expect(eventCard(page, 'Keep this event')).toBeVisible();
    await expect(eventCard(page)).toHaveCount(0);
  });
  test('expired mock session cannot edit or delete a personal event', async ({
    page,
    context,
    studentA,
    accounts,
  }) => {
    await login(page, studentA);
    await add(page);
    const listed = page.waitForResponse(
      async (response) =>
        response.request().method() === 'GET' &&
        response.url().includes('/_serverFn/') &&
        (await response.text()).includes('Education fair'),
    );
    await page.reload();
    const read = (await listed).request();
    await eventCard(page).getByRole('button', { name: 'Edit event', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Notes · optional', { exact: true }).fill('Saved before expiry');
    const edited = page.waitForRequest(isWrite);
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    const editRequest = await edited;
    await expect(dialog).toHaveCount(0);
    await eventCard(page).getByRole('button', { name: 'Delete event', exact: true }).click();
    await page.route('**/_serverFn/**', (route) =>
      isWrite(route.request()) ? route.abort('failed') : route.continue(),
    );
    const removed = page.waitForRequest(isWrite);
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
    const deleteRequest = await removed;
    await expect(dialog.getByRole('alert')).toContainText('Not removed.');
    await page.unroute('**/_serverFn/**');
    const edit = decodeServerFnRequest<{
      initiatingSessionId: string;
      fields: Record<string, unknown>;
    }>(editRequest.postData()!);
    await accounts.revokeSession(edit.data.initiatingSessionId);
    expect((await context.request.get(read.url(), { headers: headers(page) })).status()).toBe(401);
    edit.data.fields.notes = 'Must not replace my saved note';
    for (const [request, data] of [
      [editRequest, await encodeServerFnRequest(edit)],
      [deleteRequest, deleteRequest.postData()!],
    ] as const) {
      const denied = await context.request.post(request.url(), { data, headers: headers(page) });
      expect(denied.status()).toBe(401);
      expect(denied.headers()['cache-control']).toContain('no-store');
      expect((await readServerFnError(denied)).message).toBe('Sign in required');
    }
    await page.reload();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
    await expect(personal(page)).toContainText('Sign in to see your personal dates.');
    await expect(personal(page).getByRole('article')).toHaveCount(0);
    await expect(page.getByText('Saved before expiry')).toHaveCount(0);
    await login(page, studentA);
    await eventCard(page).getByRole('button', { name: 'Edit event', exact: true }).click();
    await expect(dialog.getByLabel('Notes · optional', { exact: true })).toHaveValue(
      'Saved before expiry',
    );
  });
  test('late confirmation cannot close a newer editor for the same event', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await add(page);
    let release!: () => void, reached!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
      }),
      intercepted = new Promise<void>((resolve) => {
        reached = resolve;
      });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isWrite(route.request())) return route.continue();
      const response = await route.fetch();
      reached();
      await gate;
      await route.fulfill({ response });
    });
    try {
      const edit = eventCard(page).getByRole('button', { name: 'Edit event', exact: true });
      await edit.click();
      const dialog = page.getByRole('dialog');
      const notes = dialog.getByLabel('Notes · optional', { exact: true });
      await notes.fill('First confirmed note');
      await dialog.getByLabel('Start date', { exact: false }).fill('2026-08-02');
      await dialog.getByLabel('End date · optional', { exact: true }).fill('2026-08-04');
      await page.getByRole('button', { name: 'Save event', exact: true }).click();
      await intercepted;
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /^15 Jul 2026,/ }).click();
      await expect(page).toHaveURL((url) => url.searchParams.get('day') === '2026-07-15');
      const originalURL = page.url();
      await edit.click();
      await notes.fill('Newer unsaved draft');
      await notes.focus();
      const completed = page.waitForResponse((response) => isWrite(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(
        personal(page).getByRole('article', {
          name: 'Education fair',
          exact: true,
          includeHidden: true,
        }),
      ).toHaveCount(0);
      await expect(page).toHaveURL(originalURL);
      await expect(notes).toHaveValue('Newer unsaved draft');
      await expect(notes).toBeFocused();
      await expect(page.getByRole('status').filter({ hasText: 'Event saved.' })).toHaveCount(0);
      await page.unrouteAll({ behavior: 'wait' });
      await page.goto('/calendar?lang=en&year=2026&month=8');
      await eventCard(page).getByRole('button', { name: 'Edit event', exact: true }).click();
      await expect(
        page.getByRole('dialog').getByLabel('Notes · optional', { exact: true }),
      ).toHaveValue('First confirmed note');
    } finally {
      release();
    }
  });
  test('late deletion confirmation cannot close a newly opened confirmation for the same event', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await add(page);
    await add(page, 'Keep this event');
    let release!: () => void, reached!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
      }),
      intercepted = new Promise<void>((resolve) => {
        reached = resolve;
      });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isWrite(route.request())) return route.continue();
      const response = await route.fetch();
      reached();
      await gate;
      await route.fulfill({ response });
    });
    try {
      const remove = eventCard(page).getByRole('button', { name: 'Delete event', exact: true });
      await remove.click();
      const dialog = page.getByRole('dialog', { name: 'Delete this event?', exact: true });
      await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
      await intercepted;
      await page.keyboard.press('Escape');
      await remove.click();
      const completed = page.waitForResponse((response) => isWrite(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(
        personal(page).getByRole('article', {
          name: 'Education fair',
          exact: true,
          includeHidden: true,
        }),
      ).toHaveCount(0);
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
      await expect(page.getByRole('status').filter({ hasText: 'Event removed.' })).toHaveCount(0);
      await page.unrouteAll({ behavior: 'wait' });
      await page.reload();
      await expect(eventCard(page, 'Keep this event')).toBeVisible();
      await expect(eventCard(page)).toHaveCount(0);
    } finally {
      release();
    }
  });
  test('late Calendar task save cannot close a newer editor or erase its draft', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await page.goto('/plans?lang=en');
    const tasks = page.getByRole('region', { name: /^My personal tasks\b/ });
    await tasks.getByRole('button', { name: 'Add task', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Task title' }).fill('Calendar task');
    await dialog.getByLabel('Due date · optional', { exact: true }).fill('2026-07-15');
    await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    const isTaskWrite = (request: Request) =>
      request.method() === 'POST' && Boolean(request.postData()?.includes('"taskId"'));
    let release!: () => void, reached!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
      }),
      intercepted = new Promise<void>((resolve) => {
        reached = resolve;
      });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isTaskWrite(route.request())) return route.continue();
      const response = await route.fetch();
      reached();
      await gate;
      await route.fulfill({ response });
    });
    try {
      const edit = eventCard(page, 'Calendar task').getByRole('button', {
        name: 'Edit task',
        exact: true,
      });
      await edit.click();
      const notes = dialog.getByLabel('Notes · optional', { exact: true });
      await notes.fill('First confirmed task note');
      await dialog.getByLabel('Due date · optional', { exact: true }).fill('2026-08-04');
      await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
      await intercepted;
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /^15 Jul 2026,/ }).click();
      await expect(page).toHaveURL((url) => url.searchParams.get('day') === '2026-07-15');
      const originalURL = page.url();
      await edit.click();
      await notes.fill('Newer task draft');
      await notes.focus();
      const completed = page.waitForResponse((response) => isTaskWrite(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(
        personal(page).getByRole('article', {
          name: 'Calendar task',
          exact: true,
          includeHidden: true,
        }),
      ).toHaveCount(0);
      await expect(page).toHaveURL(originalURL);
      await expect(notes).toHaveValue('Newer task draft');
      await expect(notes).toBeFocused();
      await expect(page.getByRole('status').filter({ hasText: 'Task saved.' })).toHaveCount(0);
      await page.unrouteAll({ behavior: 'wait' });
      await page.goto('/calendar?lang=en&year=2026&month=8');
      await eventCard(page, 'Calendar task')
        .getByRole('button', { name: 'Edit task', exact: true })
        .click();
      await expect(
        page.getByRole('dialog').getByLabel('Notes · optional', { exact: true }),
      ).toHaveValue('First confirmed task note');
    } finally {
      release();
    }
  });
  for (const phase of ['before-send', 'after-response'])
    test(`pending A event never enters B UI/cache or reconnect queue: ${phase}`, async ({
      page,
      context,
      studentA,
      studentB,
    }) => {
      await login(page, studentA!);
      const documentOrigin = await page.evaluate(() => performance.timeOrigin);
      let release!: () => void,
        reached!: () => void,
        writes = 0;
      const gate = new Promise<void>((resolve) => {
          release = resolve;
        }),
        intercepted = new Promise<void>((resolve) => {
          reached = resolve;
        });
      await page.route('**/_serverFn/**', async (route) => {
        if (!isWrite(route.request())) return route.continue();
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
        await personal(page).getByRole('button', { name: 'Add event', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('Start date', { exact: false }).fill('2026-07-14');
        await dialog.getByRole('textbox', { name: 'Event title' }).fill('A late private event');
        await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
        await intercepted;
        await expect(page.getByRole('button', { name: 'Saving…', exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await signOut(page);
        await login(page, studentB!, 'en', false);
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
        const search = page.getByRole('searchbox', { name: 'Search the calendar', exact: true });
        await search.fill('B chosen filter');
        await expect(page).toHaveURL((url) => url.searchParams.get('q') === 'B chosen filter');
        const bURL = page.url();
        const completed = page.waitForResponse((response) => isWrite(response.request()));
        release();
        const response = await completed;
        expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
        expect(await response.finished()).toBeNull();
        expect((await response.body()).length).toBeGreaterThan(0);
        await expect(page).toHaveURL(bURL);
        await expect(search).toHaveValue('B chosen filter');
        await expect(page.getByRole('status').filter({ hasText: 'Event saved.' })).toHaveCount(0);

        await search.fill('');
        await expect(page).toHaveURL((url) => !url.searchParams.get('q'));
        await page.getByLabel('Year', { exact: true }).selectOption('2026');
        await expect(page.getByLabel('Year', { exact: true })).toHaveValue('2026');
        await page.getByLabel('Month', { exact: true }).selectOption('7');
        const checkJuly = async () => {
          await expect(page.getByRole('heading', { name: 'July 2026', exact: true })).toBeVisible();
          await expect(search).toHaveValue('');
          await expect(
            page.getByRole('button', { name: 'Show full month', exact: true }),
          ).toHaveCount(0);
          await expect(
            personal(page).getByRole('heading', { name: 'No personal dates for this selection.' }),
          ).toBeVisible();
          await expect(personal(page).getByRole('alert')).toHaveCount(0);
          await expect(personal(page)).not.toContainText('A late private event');
        };
        await checkJuly();
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
        await context.setOffline(true);
        await context.setOffline(false);
        await page.reload();
        await checkJuly();
        expect(writes).toBe(1);
        expect(
          await page.evaluate(() =>
            [...Object.values(localStorage), ...Object.values(sessionStorage)].join(''),
          ),
        ).not.toContain('A late private event');

        // Positive control: the same date is visible only after B clears the search.
        await page.unroute('**/_serverFn/**');
        await add(page, 'B control event', { date: '2026-07-14', endDate: '' });
        await page.getByRole('button', { name: 'Show full month', exact: true }).click();
        await search.fill('B chosen filter');
        await expect(eventCard(page, 'B control event')).toHaveCount(0);
        await search.fill('');
        await expect(eventCard(page, 'B control event')).toBeVisible();
        if (phase === 'after-response') {
          await signOut(page);
          await login(page, studentA);
          await expect(eventCard(page, 'A late private event')).toBeVisible();
        }
      } finally {
        release();
      }
    });
  test('completed tasks and submitted/archived targets hide, while linked events keep their Plan label and saved filter', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await savePlan(page);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await add(page, 'Linked event', { linked: true });
    const target = personal(page).getByRole('article', {
      name: 'Japanese Government (MEXT) Scholarship',
      exact: true,
    });
    await page.getByRole('button', { name: 'Show full month', exact: true }).click();
    await expect(target).toBeVisible();
    await target.getByRole('link', { name: 'Open plan', exact: true }).click();
    const plan = page.getByRole('dialog', {
      name: 'Japanese Government (MEXT) Scholarship',
      exact: true,
    });
    await plan.getByRole('button', { name: 'Record submission', exact: true }).click();
    const submission = page.getByRole('dialog', { name: 'Record your big step.', exact: true });
    await submission
      .getByLabel('Date you submitted the application', { exact: true })
      .fill('2020-01-01');
    await submission.getByRole('checkbox').check();
    await submission.getByRole('button', { name: 'Save submission', exact: true }).click();
    await expect(submission).toHaveCount(0);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await expect(target).toHaveCount(0);
    await expect(eventCard(page, 'Linked event')).toContainText(
      'Japanese Government (MEXT) Scholarship',
    );
    await eventCard(page, 'Linked event')
      .getByRole('link', { name: 'Japanese Government (MEXT) Scholarship', exact: true })
      .click();
    await plan.getByRole('button', { name: 'Archive', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Save this for later?', exact: true })
      .getByRole('button', { name: 'Archive plan', exact: true })
      .click();
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await expect(eventCard(page, 'Linked event')).toContainText(
      'Japanese Government (MEXT) Scholarship',
    );
    await expect(
      eventCard(page, 'Linked event').getByRole('link', {
        name: 'Japanese Government (MEXT) Scholarship',
        exact: true,
      }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Filters', exact: false }).click();
    await page.getByLabel('Saved opportunities only', { exact: true }).check();
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(eventCard(page, 'Linked event')).toHaveCount(0);
    await page
      .getByRole('button', { name: 'Remove saved opportunities filter', exact: true })
      .click();
    await expect(eventCard(page, 'Linked event')).toBeVisible();
    await page.goto('/plans?lang=en');
    const tasks = page.getByRole('region', { name: /^My personal tasks\b/ });
    await tasks.getByRole('button', { name: 'Add task', exact: true }).click();
    const task = page.getByRole('dialog');
    await task.getByRole('textbox', { name: 'Task title' }).fill('Complete from Calendar');
    await task.getByLabel('Due date · optional', { exact: true }).fill('2026-07-15');
    await task.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(task).toHaveCount(0);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    const taskCard = eventCard(page, 'Complete from Calendar');
    await taskCard.getByRole('button', { name: 'Edit task', exact: true }).click();
    await task.getByRole('checkbox', { name: 'This task is complete', exact: true }).check();
    await task.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(task).toHaveCount(0);
    await expect(taskCard).toHaveCount(0);
  });
  for (const timezoneId of ['Pacific/Honolulu', 'Pacific/Kiritimati'])
    test(`event default and reload follow the real browser local date: ${timezoneId}`, async ({
      browser,
      studentA,
    }) => {
      const context = await browser.newContext({ timezoneId });
      try {
        const page = await context.newPage();
        await login(page, studentA!);
        await page.goto('/calendar?lang=en');
        expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe(
          timezoneId,
        );
        const day = new Intl.DateTimeFormat('en-CA', {
          timeZone: timezoneId,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());
        await personal(page).getByRole('button', { name: 'Add event', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByLabel('Start date', { exact: false })).toHaveValue(day);
        await dialog.getByRole('textbox', { name: 'Event title' }).fill('Local midnight event');
        await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
        await expect(dialog).toHaveCount(0);
        await page.reload();
        await eventCard(page, 'Local midnight event')
          .getByRole('button', { name: 'Edit event', exact: true })
          .click();
        await expect(dialog.getByLabel('Start date', { exact: false })).toHaveValue(day);
      } finally {
        await context.close();
      }
    });
  for (const mode of ['on', 'app-off', 'device-off'] as const)
    test(`personal filter focus, localized announcements and movement: ${mode}`, async ({
      page,
      studentA,
    }) => {
      await page.setViewportSize({ width: 1440, height: 1800 });
      await page.emulateMedia({
        reducedMotion: mode === 'device-off' ? 'reduce' : 'no-preference',
      });
      await login(page, studentA!);
      await add(page);
      await add(page, 'Study session', {
        date: '2026-07-20',
        endDate: '',
        location: '',
        notes: '',
        url: '',
      });
      await setMotionCookie(page, mode === 'app-off' ? 'off' : 'on');
      await page.goto('/calendar?lang=en&year=2026&month=7');
      const personalButton = page.getByRole('button', { name: 'Personal', exact: true });
      await personalButton.click();
      await expect(personalButton).toBeFocused();
      await expect(eventCard(page, 'Study session')).toHaveCount(1);
      const checkMove = await watchListMove(eventCard(page, 'Study session'));
      await page
        .getByRole('searchbox', { name: 'Search the calendar', exact: true })
        .fill('Study session');
      await expect(eventCard(page)).toHaveCount(0);
      await expect(
        page.getByRole('status').filter({ hasText: /\b\d+ dates and references\b/ }),
      ).toHaveText('1 dates and references');
      await checkMove(mode === 'on');
    });
});
