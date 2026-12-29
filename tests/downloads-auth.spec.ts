import { setMotionCookie } from './fixtures/motion';
import { expect, type Page, type Download, type Request } from '@playwright/test';
import {
  test,
  signInStudent,
  waitForLatestSession,
  currentSessionId,
  signOutStudent,
} from './fixtures/clerk-mock/fixtures';
import { readServerFnError } from './fixtures/server-fn-response';
import { readFile } from 'node:fs/promises';

const isPrivateRead = (request: Request) =>
  request.method() === 'GET' &&
  request.url().includes('/_serverFn/') &&
  decodeURIComponent(request.url()).includes('initiatingSessionId');
const personal = (page: Page) =>
  page.getByRole('region', { name: /Your personal dates|Jadwal pribadimu/ });
async function text(file: Download) {
  expect(await file.failure()).toBeNull();
  return readFile((await file.path())!, 'utf8');
}
async function download(page: Page, action: () => Promise<unknown>) {
  const pending = page.waitForEvent('download');
  await action();
  return pending;
}
const rpcHeaders = (page: Page) => ({
  'x-tsr-serverfn': 'true',
  origin: new URL(page.url()).origin,
});

test.describe('private downloads: mock Clerk sessions and isolated D1', () => {
  async function login(page: Page, student: string, lang = 'en') {
    await signInStudent(page, student, lang, '/plans?lang=' + lang);
  }
  async function prepare(page: Page, lang = 'en') {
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
    await plan.getByRole('checkbox', { name: 'Review official requirements', exact: true }).click();
    await expect(plan.getByRole('checkbox').first()).toBeEnabled();
    await expect(
      plan.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeChecked();
    const target = plan
      .getByLabel('Personal preparation target', { exact: true })
      .and(plan.locator('input'));
    await target.fill('2026-07-15');
    await expect(target).toBeEnabled();
    await plan
      .getByRole('textbox', { name: 'Notes to yourself', exact: true })
      .fill('日本語, notes; path\\file\nSecond line.');
    await plan.getByRole('button', { name: 'Save notes', exact: true }).click();
    await expect(
      plan.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
    ).toBeVisible();
    await plan.getByRole('button', { name: 'Add task', exact: true }).click();
    let dialog = page.getByRole('dialog').last();
    await dialog.getByRole('textbox', { name: 'Task title' }).fill('Ask for a reference');
    await dialog.getByLabel('Due date · optional', { exact: true }).fill('2026-07-14');
    await dialog.getByRole('button', { name: 'Save task', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    return plan;
  }
  async function addEvent(page: Page, title = 'Private A interview', timed = false) {
    await personal(page).getByRole('button', { name: 'Add event', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Event title' }).fill(title);
    await dialog.getByLabel('Start date', { exact: false }).fill('2026-07-14');
    await dialog.getByLabel('End date · optional', { exact: true }).fill('2026-07-15');
    await dialog
      .getByRole('textbox', { name: 'Notes · optional', exact: true })
      .fill(title + ': notes, 日本語; path\\file\nNext line.');
    await dialog
      .getByRole('textbox', { name: 'Location · optional', exact: true })
      .fill('Hall & online');
    await dialog
      .getByRole('textbox', { name: 'Event link · optional', exact: true })
      .fill('https://example.org/fair');
    if (timed) {
      await dialog.getByRole('checkbox', { name: 'All day', exact: true }).uncheck();
      await dialog.getByLabel('Start time *', { exact: true }).fill('23:30');
      await dialog.getByLabel('End time · optional', { exact: true }).fill('00:15');
    }
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  for (const lang of ['en'] as const)
    for (const width of [390])
      test(`actual summary/template bytes, Catalog appearance, nested focus and both entry points: ${width}-${lang}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA, lang);
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        const plan = await prepare(page, lang);
        const response = page.waitForResponse((response) => isPrivateRead(response.request()));
        let file = await download(page, () =>
          plan.getByRole('button', { name: 'Download plan summary', exact: true }).click(),
        );
        expect(file.suggestedFilename()).toBe('NextMajor_Plan_mext.txt');
        expect(await text(file)).toBe(
          await readFile(`tests/reference/downloads/${file.suggestedFilename()}`, 'utf8'),
        );
        const privateResponse = await response;
        expect(privateResponse.headers()['cache-control']).toContain('private');
        expect(privateResponse.headers()['cache-control']).toContain('no-store');
        const trigger = plan.getByRole('button', {
          name: 'Need help with your essay?',
          exact: true,
        });
        await trigger.click();
        const outline = page.getByRole('dialog', { name: 'Start with a real story.', exact: true });
        await expect(
          outline.getByRole('heading', { name: 'Start with a real story.', exact: true }),
        ).toBeFocused();
        await expect(page.locator('[role="dialog"][inert]')).toHaveCount(1);
        file = await download(page, () =>
          outline.getByRole('button', { name: 'Download outline', exact: true }).click(),
        );
        expect(file.suggestedFilename()).toBe('NextMajor_Essay_Outline.txt');
        expect(await text(file)).toBe(
          await readFile(`tests/reference/downloads/${file.suggestedFilename()}`, 'utf8'),
        );
        await expect(outline.getByRole('status')).not.toBeEmpty();
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(plan).toHaveCount(0);
        await page.goto('/plans?lang=' + lang);
        await expect(page.getByRole('article')).toHaveCount(1);
        await expect(page.getByRole('checkbox', { name: /Ask for a reference/ })).toBeVisible();
        const entry = page.getByRole('button', { name: 'Open essay outline', exact: true });
        const baseline = width === 390 ? 'current-catalog' : 'reference';
        await expect(entry.locator('..')).toHaveScreenshot([
          baseline,
          'downloads',
          `${width}-${lang}-tip.png`,
        ]);
        await entry.click();
        await page.evaluate(() => document.fonts.ready);
        await expect(outline.locator('.whitespace-pre-wrap')).toHaveScreenshot([
          baseline,
          'downloads',
          `${width}-${lang}-template.png`,
        ]);
        await outline.getByRole('button', { name: 'Back', exact: true }).click();
        await expect(entry).toBeFocused();
        await entry.click();
        await expect(outline.getByRole('heading')).toBeFocused();
        await page.locator('[data-slot="dialog-overlay"]').click({ position: { x: 2, y: 2 } });
        await expect(outline).toHaveCount(0);
        await expect(entry).toBeFocused();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });
  for (const [motion, reducedMotion] of [
    ['off', 'no-preference'],
    ['on', 'reduce'],
  ] as const)
    test(`template dialog respects app/OS motion and keeps download feedback: ${motion}-${reducedMotion}`, async ({
      page,
      studentA,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await login(page, studentA);
      await prepare(page);
      await setMotionCookie(page, motion);
      await page.goto('/plans?lang=en');
      await page.getByRole('button', { name: 'Open essay outline', exact: true }).click();
      const dialog = page.getByRole('dialog');
      expect(await dialog.evaluate((element) => getComputedStyle(element).animationName)).toBe(
        'none',
      );
      const file = await download(page, () =>
        dialog.getByRole('button', { name: 'Download outline', exact: true }).click(),
      );
      expect(await text(file)).toContain('STUDY ESSAY OUTLINE');
      await expect(dialog.getByRole('status')).toContainText('ready to download');
    });
  test('mixed Calendar download keeps migrated, confirmed Route and owner dates', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await page.evaluate(() => {
      document.cookie = 'calendar_download=1; Path=/';
    });
    await page.goto('/calendar?year=2026&month=6');
    await personal(page).getByRole('button', { name: 'Add event', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: 'Event title' }).fill('Private visit');
    await dialog.getByLabel('Start date', { exact: false }).fill('2026-06-14');
    await dialog.getByRole('button', { name: 'Save event', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    const file = await download(page, () =>
      page.getByRole('button', { name: 'Download this month’s dates (.ics)' }).click(),
    );
    const content = (await text(file)).replace(/\r\n[ \t]/g, '');
    expect(content).toContain('SUMMARY:Personal event: Private visit');
    expect(content).toContain('UID:nextmajor-calendar-catalog_lpdp_2026-2__milestone');
    expect(content.match(/^UID:nextmajor-calendar-catalog_/gm)).toHaveLength(3);
    expect(content).toContain('DTSTART;VALUE=DATE:20260612\r\nDTEND;VALUE=DATE:20260613');
    expect(content).toContain('URL:https://provider.example/direct');
    expect(content).not.toContain('Summer admission: Study intake');
    await page.goto('/calendar?year=2026&month=6&kind=official&q=Direct%20admission');
    await expect(
      page.getByLabel('Year', { exact: true }).getByRole('option', { name: '2035' }),
    ).toHaveCount(1);
    const button = page.getByRole('button', { name: 'Download this month’s dates (.ics)' });
    await expect(button).toBeEnabled();
    const filtered = (await text(await download(page, () => button.click()))).replace(
      /\r\n[ \t]/g,
      '',
    );
    expect(filtered.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(filtered).toContain(
      'UID:nextmajor-calendar-catalog_oxford-graduate_2026_direct_deadline@nextmajor.local',
    );
  });
  test('calendar month, individual event and Settings files contain confirmed owner data, all-day ends, timed local semantics and English names', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await prepare(page);
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await addEvent(page);
    await page.getByRole('button', { name: 'Show full month', exact: true }).click();
    let file = await download(page, () =>
      page.getByRole('button', { name: 'Download this month’s dates (.ics)', exact: true }).click(),
    );
    let content = (await text(file)).replace(/\r\n[ \t]/g, '');
    expect(content).toContain('SUMMARY:Personal target: Japanese Government (MEXT) Scholarship');
    expect(content).toContain('SUMMARY:Personal task: Ask for a reference');
    expect(content).toContain('SUMMARY:Personal event: Private A interview');
    expect(content).toContain('DTSTART;VALUE=DATE:20260714\r\nDTEND;VALUE=DATE:20260716');
    expect(content).toContain('LOCATION:Hall & online');
    expect(content).toContain('URL:https://example.org/fair');
    await page.goto('/calendar?lang=en&year=2026&month=7');
    await addEvent(page, 'Overnight interview', true);
    const card = personal(page).getByRole('article', { name: 'Overnight interview', exact: true });
    file = await download(page, () =>
      card.getByRole('button', { name: 'Download .ics', exact: true }).click(),
    );
    content = (await text(file)).replace(/\r\n[ \t]/g, '');
    expect(content.match(/BEGIN:VEVENT\r\n/g)).toHaveLength(1);
    expect(content).toContain('DTSTART:20260714T233000\r\nDTEND:20260715T001500');
    expect(content).not.toContain('233000Z');
    await page.goto('/settings?lang=id');
    file = await download(page, () =>
      page.getByRole('button', { name: 'Download .ics', exact: true }).click(),
    );
    expect(file.suggestedFilename()).toBe('NextMajor_Personal_Calendar.ics');
    content = (await text(file)).replace(/\r\n[ \t]/g, '');
    expect(content).toContain('SUMMARY:Personal event: Overnight interview');
    expect(content).not.toContain('SUMMARY:Official schedule');
    await page.goto('/settings?lang=en');
    file = await download(page, () =>
      page.getByRole('button', { name: 'Download .ics', exact: true }).click(),
    );
    expect(file.suggestedFilename()).toBe('NextMajor_Personal_Calendar.ics');
  });
  test('failed note saves retain the draft but only confirmed D1 notes reach summaries; failed reads do not download or replay', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA);
    const plan = await prepare(page);
    const notes = plan.getByRole('textbox', { name: 'Notes to yourself', exact: true });
    await notes.fill('UNCONFIRMED secret draft');
    let writes = 0;
    await page.route('**/_serverFn/**', (route) => {
      if (route.request().method() === 'POST' && route.request().postData()?.includes('"notes"')) {
        writes++;
        return route.abort('failed');
      }
      return route.continue();
    });
    await plan.getByRole('button', { name: 'Save notes', exact: true }).click();
    await expect(plan.getByRole('alert')).toContainText('Your draft is still here');
    const file = await download(page, () =>
      plan.getByRole('button', { name: 'Download plan summary', exact: true }).click(),
    );
    const content = await text(file);
    expect(content).toContain('日本語, notes; path\\file\nSecond line.');
    expect(content).not.toContain('UNCONFIRMED');
    await expect(notes).toHaveValue('UNCONFIRMED secret draft');
    await page.unroute('**/_serverFn/**');
    const downloads: Download[] = [];
    page.on('download', (file) => downloads.push(file));
    await page.route('**/_serverFn/**', (route) =>
      isPrivateRead(route.request()) ? route.abort('failed') : route.continue(),
    );
    await plan.getByRole('button', { name: 'Download plan summary', exact: true }).click();
    await expect(plan.getByRole('alert').filter({ hasText: 'Could not download' })).toBeVisible();
    await context.setOffline(true);
    await context.setOffline(false);
    await expect(notes).toHaveValue('UNCONFIRMED secret draft');
    expect(writes).toBe(1);
    expect(downloads).toHaveLength(0);
    await page.unroute('**/_serverFn/**');
    const recovered = await download(page, () =>
      plan.getByRole('button', { name: 'Download plan summary', exact: true }).click(),
    );
    expect(await text(recovered)).toContain('日本語, notes; path\\file\nSecond line.');
    await expect(notes).toHaveValue('UNCONFIRMED secret draft');
    await plan.getByRole('button', { name: 'Save notes', exact: true }).click();
    await expect(
      plan.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
    ).toBeVisible();
    const saved = await download(page, () =>
      plan.getByRole('button', { name: 'Download plan summary', exact: true }).click(),
    );
    expect(await text(saved)).toContain('UNCONFIRMED secret draft');
  });
  for (const kind of ['summary', 'calendar'] as const)
    test(`expired sessions cannot read or download ${kind}`, async ({
      page,
      context,
      studentA,
      accounts,
    }) => {
      await login(page, studentA);
      await prepare(page);
      if (kind === 'calendar') {
        await page.goto('/calendar?lang=en&year=2026&month=7');
        await addEvent(page);
        await page.goto('/settings?lang=en');
      }
      const session = await currentSessionId(page);
      expect(session).toBeTruthy();
      const action = page.getByRole('button', {
        name: kind === 'summary' ? 'Download plan summary' : 'Download .ics',
        exact: true,
      });
      const privateAction = action.and(page.locator(':not([aria-haspopup="dialog"])'));
      let downloads = 0,
        reads = 0;
      page.on('download', () => downloads++);
      page.on('request', (request) => {
        if (isPrivateRead(request)) reads++;
      });
      const pending = page.waitForRequest(isPrivateRead);
      const control = await download(page, () => privateAction.click());
      const request = await pending;
      expect(await control.failure()).toBeNull();
      expect(downloads).toBe(1);
      expect(reads).toBeGreaterThan(0);
      downloads = 0;
      await accounts.revokeSession(session!);
      expect(
        (await context.request.get(request.url(), { headers: rpcHeaders(page) })).status(),
      ).toBe(401);
      const denied = await context.request.get(request.url(), { headers: rpcHeaders(page) });
      expect(denied.status()).toBe(401);
      expect(denied.headers()['cache-control']).toContain('private');
      expect(denied.headers()['cache-control']).toContain('no-store');
      expect((await readServerFnError(denied)).message).toBe('Sign in required');
      await page.reload();
      await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
      await expect(privateAction).toHaveCount(0);
      if (kind === 'calendar') {
        await expect(action).toHaveAttribute('aria-haspopup', 'dialog');
        reads = 0;
        await action.click();
        await expect(
          page.getByRole('dialog', { name: 'Sign in with an email code', exact: true }),
        ).toBeVisible();
        expect(reads).toBe(0);
      } else await expect(action).toHaveCount(0);
      expect(downloads).toBe(0);
    });
  for (const kind of ['summary', 'calendar'] as const)
    for (const phase of ['before-send', 'after-response'] as const)
      for (const nextAccount of ['signed-out', 'student-B'] as const)
        test(`late A ${kind} read cannot download after ${nextAccount}: ${phase}`, async ({
          page,
          context,
          studentA,
          studentB,
        }) => {
          await login(page, studentA);
          await prepare(page);
          if (kind === 'calendar') {
            await page.goto('/calendar?lang=en&year=2026&month=7');
            await addEvent(page);
            await page.goto('/settings?lang=en');
          }
          const aSession = await currentSessionId(page),
            timeOrigin = await page.evaluate(() => performance.timeOrigin);
          expect(aSession).not.toBeNull();
          await page.evaluate(() => {
            document.documentElement.dataset.downloadClicks = '0';
            document.addEventListener(
              'click',
              (event) => {
                if (
                  event.target instanceof HTMLAnchorElement &&
                  event.target.hasAttribute('download')
                ) {
                  document.documentElement.dataset.downloadClicks = String(
                    Number(document.documentElement.dataset.downloadClicks || 0) + 1,
                  );
                }
              },
              true,
            );
          });
          const button = page.getByRole('button', {
            name: kind === 'summary' ? 'Download plan summary' : 'Download .ics',
            exact: true,
          });
          const callbacks = () => page.evaluate(() => window.__nextmajorDownloadCallbacks);
          const control = await download(page, () => button.click());
          expect(await control.failure()).toBeNull();
          await expect.poll(callbacks).toEqual({ started: 1, finished: [1] });
          await expect(page.locator('html')).toHaveAttribute('data-download-clicks', '1');
          const downloads: Download[] = [];
          page.on('download', (file) => downloads.push(file));
          let release!: () => void,
            reached!: () => void,
            finished!: () => void,
            held = false,
            heldRequest: Request | undefined;
          const gate = new Promise<void>((resolve) => {
              release = resolve;
            }),
            intercepted = new Promise<void>((resolve) => {
              reached = resolve;
            }),
            completed = new Promise<void>((resolve) => {
              finished = resolve;
            });
          await page.route('**/_serverFn/**', async (route) => {
            if (
              held ||
              !isPrivateRead(route.request()) ||
              (kind === 'summary' && !decodeURIComponent(route.request().url()).includes('planId'))
            )
              return route.continue();
            held = true;
            heldRequest = route.request();
            try {
              if (phase === 'before-send') {
                reached();
                await gate;
                // Send with the current real cookie jar, not A's headers captured before the delay.
                const response = await context.request.get(route.request().url(), {
                  headers: rpcHeaders(page),
                });
                await route.fulfill({ response });
              } else {
                const response = await route.fetch();
                expect(response.headers()['cache-control']).toContain('no-store');
                reached();
                await gate;
                await route.fulfill({ response });
              }
            } finally {
              finished();
            }
          });
          const switcher = await context.newPage();
          try {
            const oldReads: Request[] = [],
              trackRead = (request: Request) => {
                if (isPrivateRead(request)) oldReads.push(request);
              };
            page.on('request', trackRead);
            await button.click();
            await intercepted;
            expect(await callbacks()).toEqual({ started: 2, finished: [1] });
            await expect.poll(() => oldReads.length).toBe(kind === 'summary' ? 2 : 3);
            page.off('request', trackRead);
            await switcher.goto('/plans?lang=en');
            await currentSessionId(switcher);
            await signOutStudent(switcher);
            await expect.poll(() => currentSessionId(page)).toBeNull();
            expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
            if (nextAccount === 'student-B') {
              await signInStudent(switcher, studentB);
              const bSession = await waitForLatestSession(page, switcher);
              expect(bSession).not.toBeNull();
              expect(bSession).not.toBe(aSession);
              if (kind === 'summary') {
                await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
                  'Plan unavailable.',
                );
                await page.keyboard.press('Escape');
              }
            }
            await expect(page.getByRole('dialog')).toHaveCount(0);
            release();
            await completed;
            const response = (await heldRequest!.response())!;
            expect(response.status()).toBe(
              phase === 'after-response' ? 200 : nextAccount === 'signed-out' ? 401 : 403,
            );
            expect(response.headers()['cache-control']).toContain('private');
            expect(response.headers()['cache-control']).toContain('no-store');
            await Promise.all(
              oldReads.map(async (request) => {
                const received = (await request.response())!;
                expect(await received.finished()).toBeNull();
                expect((await received.body()).length).toBeGreaterThan(0);
              }),
            );
            await expect.poll(callbacks).toEqual({ started: 2, finished: [1, 2] });
            expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
            expect(downloads).toHaveLength(0);
            await expect(page.locator('html')).toHaveAttribute('data-download-clicks', '1');
            await page.unroute('**/_serverFn/**');
            const stale = await context.request.get(heldRequest!.url(), {
              headers: rpcHeaders(page),
            });
            expect(stale.status()).toBe(nextAccount === 'signed-out' ? 401 : 403);
            expect(stale.headers()['cache-control']).toContain('no-store');
            expect((await readServerFnError(stale)).message).toBe(
              nextAccount === 'signed-out' ? 'Sign in required' : 'Account changed',
            );
            if (nextAccount === 'signed-out') {
              await expect(
                page.getByRole('button', { name: 'Get started', exact: true }),
              ).toBeVisible();
              return;
            }
            if (kind === 'summary') {
              const bSession = (await currentSessionId(page))!;
              const foreignURL = heldRequest!
                .url()
                .replaceAll(encodeURIComponent(aSession!), encodeURIComponent(bSession));
              const foreign = await context.request.get(foreignURL, { headers: rpcHeaders(page) });
              expect(foreign.status()).toBe(404);
              expect((await readServerFnError(foreign)).message).toBe(
                'Plan or opportunity unavailable',
              );
            }
            await page.goto('/calendar?lang=en&year=2026&month=7');
            await currentSessionId(page);
            await expect(personal(page)).not.toContainText('Private A interview');
            await expect(personal(page)).not.toContainText(
              'Japanese Government (MEXT) Scholarship',
            );
            await addEvent(page, 'Student B event');
            await page.goto('/settings?lang=en');
            const file = await download(page, () =>
              page.getByRole('button', { name: 'Download .ics', exact: true }).click(),
            );
            const content = (await text(file)).replace(/\r\n[ \t]/g, '');
            expect(content).toContain('Student B event');
            expect(content).not.toContain('Private A interview');
            expect(content).not.toContain('Japanese Government (MEXT) Scholarship');
            expect(downloads).toEqual([file]);
          } finally {
            release();
            await switcher.close();
          }
        });
});
