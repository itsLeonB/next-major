import { setMotionCookie } from './fixtures/motion';
import { expect, type Page, type Request } from '@playwright/test';
import {
  test,
  signInStudent,
  currentSessionId,
  signOutStudent,
} from './fixtures/clerk-mock/fixtures';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

test.use({ trace: 'off' });
test.describe('Plans features with mock Clerk sessions and local D1', () => {
  async function login(page: Page, student: string, lang = 'en') {
    await signInStudent(page, student, lang, '/explore?lang=' + lang);
    await expect(page.getByRole('link', { name: 'My plans', exact: true })).toBeVisible();
  }
  const signOut = signOutStudent;
  const save = (page: Page) =>
    page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true });
  const isSave = (request: Request) =>
    request.method() === 'POST' &&
    request.url().includes('/_serverFn/') &&
    Boolean(request.postData()?.includes('opportunityId'));
  async function plans(page: Page) {
    await page.getByRole('link', { name: 'Plans', exact: true }).click();
  }
  const assertEmpty = async (page: Page) => {
    await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(0);
  };

  for (const lang of ['en'])
    for (const width of [390, 1440]) {
      test(
        'mock session, keyboard and reduced-motion Plans at ' + width + ': ' + lang,
        async ({ page, studentA }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await login(page, studentA!, lang);
          const button = page.getByRole('button', {
            name: 'Save ' + 'Chevening Scholarship',
            exact: true,
          });
          const plansLink = page.getByRole('link', { name: 'Plans', exact: true });
          await expect(plansLink.locator('[data-slot=badge]')).toHaveCount(0);
          await button.focus();
          await page.keyboard.press('Enter');
          await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
          if (width === 390) await expect(plansLink.getByText('1', { exact: true })).toBeVisible();
          await plansLink.click();
          await expect(page.getByRole('article')).toHaveCount(1);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          ).toBe(true);
          await page.reload();
          await expect(page.getByRole('article')).toHaveCount(1);
          await page.evaluate(() => document.fonts.ready);
          await expect(page.getByRole('article')).toHaveScreenshot([
            'current-catalog',
            'preparation',
            `${width}-${lang}-0-card.png`,
          ]);
        },
      );
    }

  test('published Plans save from details and reopen after reload', async ({ page, studentA }) => {
    await login(page, studentA);
    const dialog = page.getByRole('dialog');
    for (const name of ['Commonwealth Master’s Scholarships', 'Oxford graduate admissions']) {
      await page.getByRole('searchbox').fill(name);
      await page
        .getByRole('article', { name, exact: true })
        .getByRole('button', { name: 'View details' })
        .click();
      const write = page.waitForRequest(isSave);
      await dialog.getByRole('button', { name: 'Save & start a plan' }).click();
      await expect(dialog.getByRole('button', { name: 'Open plan' })).toBeVisible();
      const request = await write;
      const body = decodeServerFnRequest(request.postData()!);
      body.data.lastSource = { name: 'Forged' };
      const forged = await page.request.post(request.url(), {
        data: await encodeServerFnRequest(body),
        headers: request.headers(),
      });
      expect((await readServerFnError(forged)).message).toContain('unrecognized_keys');
      await dialog.getByRole('button', { name: 'Back', exact: true }).click();
    }
    await plans(page);
    await expect(page.getByRole('article')).toHaveCount(2);
    await page.getByRole('link', { name: 'Oxford graduate admissions', exact: true }).click();
    await expect(dialog).toContainText('Oxford graduate admissions');
    await page.reload();
    await expect(dialog).toContainText('United Kingdom');
    await expect(dialog.getByRole('link', { name: /Check official requirements/ })).toHaveAttribute(
      'href',
      'https://www.ox.ac.uk/admissions/graduate/application-guide',
    );
  });

  test('published Plans save together with migrated choices', async ({ page, studentA }) => {
    await login(page, studentA);
    await page.getByRole('searchbox').fill('MEXT');
    await page
      .getByRole('checkbox', {
        name: 'Compare Japanese Government (MEXT) Scholarship',
        exact: true,
      })
      .check();
    await page.getByRole('searchbox').fill('Commonwealth');
    await page
      .getByRole('checkbox', { name: 'Compare Commonwealth Master’s Scholarships', exact: true })
      .check();
    await page.getByRole('button', { name: 'Compare (2)' }).click();
    await page.getByRole('button', { name: 'Save choices & continue' }).click();
    await expect(page.getByRole('button', { name: /20 XP/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('article')).toHaveCount(2);
    for (const name of [
      'Commonwealth Master’s Scholarships',
      'Japanese Government (MEXT) Scholarship',
    ])
      await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
  });

  test('duplicate confirmed requests create one Plan and another A session reads D1', async ({
    page,
    browser,
    studentA,
  }) => {
    await login(page, studentA!);
    const requestPromise = page.waitForRequest(isSave);
    const responsePromise = page.waitForResponse((response) => isSave(response.request()));
    await save(page).click();
    const request = await requestPromise;
    const first = await responsePromise;
    expect(first.headers()['cache-control']).toContain('private');
    expect(first.headers()['cache-control']).toContain('no-store');
    const duplicates = await Promise.all(
      [1, 2].map(() =>
        page.request.post(request.url(), { data: request.postData()!, headers: request.headers() }),
      ),
    );
    for (const response of duplicates) {
      expect(response.ok()).toBe(true);
      expect(await response.text()).toBe(await first.text());
    }
    await plans(page);
    await expect(page.getByRole('article')).toHaveCount(1);
    const second = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      locale: 'en-GB',
      timezoneId: 'Asia/Jakarta',
    });
    try {
      const other = await second.newPage();
      await login(other, studentA);
      expect(await currentSessionId(other)).not.toBe(await currentSessionId(page));
      await plans(other);
      await expect(other.getByRole('article')).toHaveCount(1);
      await expect(other.getByRole('article')).toContainText('Chevening Scholarship');
    } finally {
      await second.close();
    }
  });

  test('B and anonymous direct reads reject A Plan; forged write fields do not grant ownership', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await save(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await plans(page);
    const detail = page.waitForRequest(
      (request) =>
        request.url().includes('/_serverFn/') &&
        decodeURIComponent(request.url()).includes('planId'),
    );
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    const request = await detail;
    const planPath = new URL(page.url()).pathname;
    const ownerSession = await currentSessionId(page);
    expect(ownerSession).toBeTruthy();
    const context = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      locale: 'en-GB',
      timezoneId: 'Asia/Jakarta',
    });
    const anonymous = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      locale: 'en-GB',
      timezoneId: 'Asia/Jakarta',
    });
    try {
      const other = await context.newPage();
      await login(other, studentB!);
      await other.goto(planPath + '?lang=en');
      await expect(other.getByRole('alert')).toContainText('Plan unavailable');
      await expect.poll(() => currentSessionId(other)).toBeTruthy();
      const headers = { 'x-tsr-serverfn': 'true', origin: new URL(request.url()).origin };
      const replay = await context.request.get(request.url(), { headers });
      expect(replay.status()).toBe(403); // Captured A session ID cannot bind B's request.
      expect(await replay.text()).not.toContain('Chevening Scholarship');
      expect(replay.headers()['cache-control']).toContain('no-store');
      const currentSession = await currentSessionId(other);
      expect(currentSession).toBeTruthy();
      const ownedRequest = request
        .url()
        .replaceAll(encodeURIComponent(ownerSession!), encodeURIComponent(currentSession!));
      expect(ownedRequest).not.toBe(request.url());
      const foreign = await context.request.get(ownedRequest, { headers });
      expect(foreign.status()).toBe(404); // Valid B session, but A owns the resource.
      expect(await foreign.text()).not.toContain('Chevening Scholarship');
      const guest = await anonymous.request.get(request.url(), { headers });
      expect(guest.status()).toBe(401);
      expect(await guest.text()).not.toContain('Chevening Scholarship');
      await other.goto('/explore?lang=en');
      const write = other.waitForRequest(isSave);
      await save(other).click();
      const ownWrite = await write;
      await expect(other.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
      await plans(other);
      await expect(other.getByRole('article')).toHaveCount(1);
      const ownPlan = await other
        .getByRole('link', { name: 'Open plan', exact: true })
        .getAttribute('href');
      expect(ownPlan).toBeTruthy();
      expect(ownPlan).not.toContain(planPath);
      const body = decodeServerFnRequest(ownWrite.postData()!);
      body.data.planId = planPath.split('/').at(-1);
      body.data.studentId = 'another-student';
      const forged = await context.request.post(ownWrite.url(), {
        data: await encodeServerFnRequest(body),
        headers: ownWrite.headers(),
      });
      expect((await readServerFnError(forged)).message.includes('unrecognized_keys')).toBe(true);
      expect(forged.headers()['cache-control']).toContain('private');
      expect(forged.headers()['cache-control']).toContain('no-store');
      await other.reload();
      await expect(other.getByRole('article')).toHaveCount(1);
      await expect(other.getByRole('link', { name: 'Open plan', exact: true })).toHaveAttribute(
        'href',
        ownPlan!,
      );
      await page.reload();
      await expect(
        page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
      ).toHaveValue('');
      await expect(
        page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
      ).not.toBeChecked();
    } finally {
      await context.close();
      await anonymous.close();
    }
  });

  for (const phase of ['before-send', 'after-response']) {
    test(
      'pending A save stays isolated after sign-out and B login: ' + phase,
      async ({ page, context, studentA, studentB }) => {
        await login(page, studentA!);
        const timeOrigin = await page.evaluate(() => performance.timeOrigin);
        let release!: () => void;
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        let reached!: () => void;
        const intercepted = new Promise<void>((resolve) => {
          reached = resolve;
        });
        let writes = 0;
        page.on('request', (request) => {
          if (isSave(request)) writes++;
        });
        await page.route('**/_serverFn/**', async (route) => {
          if (!isSave(route.request())) return route.continue();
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
          await save(page).click();
          await intercepted;
          await expect(page.getByRole('status').filter({ hasText: 'Saving…' })).toBeVisible();
          await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(0);
          await signOut(page);
          // Login on the same document so an old mutation can still finish.
          await signInStudent(page, studentB);
          expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
          const completed = page.waitForResponse((response) => isSave(response.request()));
          release();
          const response = await completed;
          expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
          expect(await response.finished()).toBeNull();
          expect((await response.body()).length).toBeGreaterThan(0);
          await plans(page);
          await assertEmpty(page);
          await context.setOffline(true);
          await context.setOffline(false);
          await page.reload();
          await assertEmpty(page);
          expect(writes).toBe(1);
          expect(await page.content()).not.toContain('Saved to your account.');
          if (phase === 'after-response') {
            await page.unrouteAll({ behavior: 'wait' });
            await signOut(page);
            await login(page, studentA);
            await plans(page);
            await expect(page.getByRole('article')).toHaveCount(1);
            await expect(page.getByRole('article')).toContainText('Chevening Scholarship');
          }
        } finally {
          release();
        }
      },
    );
  }

  test('failed save stays unconfirmed and reconnect does not replay it', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    let writes = 0;
    await page.route('**/_serverFn/**', (route) => {
      if (!isSave(route.request())) return route.continue();
      writes++;
      return route.abort('failed');
    });
    await page.getByRole('searchbox').fill('Chevening');
    await save(page).click();
    await expect(page.getByRole('alert')).toContainText('Not saved.');
    await expect(page.getByRole('searchbox')).toHaveValue('Chevening');
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toHaveCount(0);
    await context.setOffline(true);
    await context.setOffline(false);
    await plans(page);
    await assertEmpty(page);
    expect(writes).toBe(1);
    await page.unroute('**/_serverFn/**');
    await page.getByRole('link', { name: 'Explore', exact: true }).click();
    await save(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await plans(page);
    await page.reload();
    await expect(page.getByRole('article')).toHaveCount(1);
  });

  const isNotes = (request: Request) =>
    request.method() === 'POST' &&
    request.url().includes('/_serverFn/') &&
    Boolean(request.postData()?.includes('"notes"'));
  const isCheck = (request: Request) =>
    request.method() === 'POST' &&
    request.url().includes('/_serverFn/') &&
    Boolean(request.postData()?.includes('"checked"'));
  async function openPreparation(page: Page) {
    await save(page).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await plans(page);
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeVisible();
  }
  async function sameDocumentLogin(page: Page, student: string) {
    await signInStudent(page, student);
    await expect(page.getByRole('link', { name: 'My plans', exact: true })).toBeVisible();
  }

  for (const lang of ['en'] as const)
    for (const width of [390]) {
      test(`preparation: compare, reopen, checks, notes, XP, keyboard and legacy visuals ${width}-${lang}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA!, lang);
        const compare = async () => {
          await page
            .getByRole('checkbox', { name: 'Compare ' + 'Chevening Scholarship', exact: true })
            .check();
          await page
            .getByRole('checkbox', {
              name: 'Compare ' + 'Australia Awards Scholarships — Indonesia',
              exact: true,
            })
            .check();
          await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
          await page.getByRole('button', { name: 'Save choices & continue', exact: true }).click();
          await expect(page).toHaveURL(/\/plans$/);
          await expect(page.getByRole('article')).toHaveCount(2);
          if (width === 390)
            await expect(
              page
                .getByRole('link', { name: 'Plans', exact: true })
                .getByText('2', { exact: true }),
            ).toBeVisible();
          await expect(page.getByRole('button', { name: /20 XP/ })).toBeVisible();
        };
        await compare();
        await page.getByRole('link', { name: 'Explore', exact: true }).click();
        await compare(); // The same Plans and one comparison award, not two new records.
        const card = page
          .getByRole('article')
          .filter({ has: page.getByRole('link', { name: 'Chevening Scholarship', exact: true }) });
        await page.evaluate(() => document.fonts.ready);
        await card.getByRole('link', { name: 'Chevening Scholarship', exact: true }).click();
        const dialog = page.getByRole('dialog');
        const names = [
          'Review official requirements',
          'CV or activity record ready',
          'Academic documents ready',
          'Essay or study plan ready',
          'Additional documents reviewed',
        ];
        const checklist = dialog
          .getByRole('group', { name: 'Preparation checklist', exact: true })
          .locator('.preparation-checks');
        await expect(checklist).toHaveScreenshot([
          'reference',
          'preparation',
          `${width}-${lang}-0-checks.png`,
        ]);
        for (let index = 0; index < names.length; index++) {
          const checkbox = dialog.getByRole('checkbox', { name: names[index], exact: true });
          await checkbox.focus();
          await page.keyboard.press('Space');
          await expect(checkbox).toBeEnabled();
          await expect(checkbox).toBeChecked();
          await expect(checkbox).toBeFocused();
          if (index === 0 || index === 4) {
            await checkbox.blur();
            // The saved reference opens a persisted Plan without a temporary XP banner.
            const award = dialog.getByRole('status').filter({ hasText: /\+\d+ XP/ });
            await expect(award).toBeVisible();
            expect(
              await dialog
                .locator('.plan-confetti')
                .evaluateAll((elements) =>
                  elements.every((el) => getComputedStyle(el).display === 'none'),
                ),
            ).toBe(true);
            await expect(award).toBeHidden();
            await expect(checklist).toHaveScreenshot([
              'reference',
              'preparation',
              `${width}-${lang}-${index + 1}-checks.png`,
            ]);
          }
        }
        await expect(
          dialog.getByRole('progressbar', { name: 'Preparation progress', exact: true }),
        ).toHaveJSProperty('value', 5);
        await expect(
          dialog.getByRole('progressbar', { name: 'Preparation progress', exact: true }),
        ).toHaveJSProperty('max', 5);
        await dialog.getByRole('checkbox', { name: names[0], exact: true }).click();
        await expect(dialog.getByRole('checkbox', { name: names[0], exact: true })).toBeEnabled();
        await expect(
          dialog.getByRole('checkbox', { name: names[0], exact: true }),
        ).not.toBeChecked();
        await dialog.getByRole('checkbox', { name: names[0], exact: true }).click();
        await expect(dialog.getByRole('checkbox', { name: names[0], exact: true })).toBeChecked();
        const note = dialog.getByRole('textbox', { name: 'Notes to yourself', exact: true });
        await expect(note).toHaveAttribute('maxlength', '5000');
        await note.fill('Confirm language requirements.');
        const saveNote = dialog.getByRole('button', { name: 'Save notes', exact: true });
        expect((await saveNote.boundingBox())!.width).toBeLessThan(
          (await note.boundingBox())!.width,
        );
        await saveNote.click();
        await expect(
          dialog.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
        ).toBeVisible();
        await page.reload();
        await expect(
          page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
        ).toHaveValue('Confirm language requirements.');
        await page.getByRole('button', { name: 'Done for now', exact: true }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(
          page.getByRole('link', { name: 'Chevening Scholarship', exact: true }),
        ).toBeFocused();
        await expect(page.getByRole('button', { name: /85 XP/ })).toBeVisible();
        await page.getByRole('button', { name: /85 XP/ }).click();
        await expect(page.getByRole('dialog')).toContainText('Opportunity seeker');
        await expect(page.getByRole('dialog')).toContainText('Five preparation steps reviewed.');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });
    }

  test('preparation: pending and failed notes keep newer draft input and never replay on reconnect', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await openPreparation(page);
    const note = page.getByRole('textbox', { name: 'Notes to yourself', exact: true });
    await note.fill('First confirmed version');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const intercepted = new Promise<void>((resolve) => {
      reached = resolve;
    });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isNotes(route.request())) return route.continue();
      const response = await route.fetch();
      reached();
      await gate;
      await route.fulfill({ response });
    });
    try {
      await page.getByRole('button', { name: 'Save notes', exact: true }).click();
      await intercepted;
      await expect(page.getByRole('status').filter({ hasText: 'Saving notes…' })).toBeVisible();
      await note.fill('New draft typed while saving');
      const completed = page.waitForResponse((response) => isNotes(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(note).toHaveValue('New draft typed while saving');
      await expect(
        page.getByRole('status').filter({ hasText: 'You have unsaved changes.' }),
      ).toBeVisible();
      await expect(
        page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
      ).toHaveCount(0);
    } finally {
      release();
      await page.unroute('**/_serverFn/**');
    }
    let writes = 0;
    await page.route('**/_serverFn/**', (route) => {
      if (!isNotes(route.request())) return route.continue();
      writes++;
      return route.abort('failed');
    });
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Your draft is still here.');
    await expect(note).toHaveValue('New draft typed while saving');
    await context.setOffline(true);
    await context.setOffline(false);
    expect(writes).toBe(1);
    await page.unroute('**/_serverFn/**');
    const reader = await context.newPage();
    try {
      await reader.goto(page.url());
      await expect(
        reader.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
      ).toHaveValue('First confirmed version');
    } finally {
      await reader.close();
    }
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue(
      'New draft typed while saving',
    );
  });

  test('preparation confirmed after closing its editor refreshes the same-session cards and Passport', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await openPreparation(page);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const intercepted = new Promise<void>((resolve) => {
      reached = resolve;
    });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isCheck(route.request())) return route.continue();
      reached();
      await gate;
      await route.continue();
    });
    try {
      await page
        .getByRole('checkbox', { name: 'Review official requirements', exact: true })
        .click();
      await intercepted;
      await page.getByRole('button', { name: 'Done for now', exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('article')).toContainText('0/5');
      const completed = page.waitForResponse((response) => isCheck(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(page.getByRole('article')).toContainText('1/5');
      await expect(page.getByRole('button', { name: /25 XP/ })).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByText('Your choice is clearer now', { exact: true })).toHaveCount(0);
    } finally {
      release();
      await page.unroute('**/_serverFn/**');
    }
  });

  test('preparation: reversed note arrival reports a real conflict and keeps the unsaved draft', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await openPreparation(page);
    const url = page.url();
    const other = await context.newPage();
    await other.goto(url);
    const old = page.getByRole('textbox', { name: 'Notes to yourself', exact: true });
    const newer = other.getByRole('textbox', { name: 'Notes to yourself', exact: true });
    await expect(newer).toHaveValue('');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const intercepted = new Promise<void>((resolve) => {
      reached = resolve;
    });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isNotes(route.request())) return route.continue();
      reached();
      await gate;
      await route.continue();
    });
    try {
      await old.fill('Older delayed draft');
      await page.getByRole('button', { name: 'Save notes', exact: true }).click();
      await intercepted;
      await newer.fill('Newer confirmed note');
      await other.getByRole('button', { name: 'Save notes', exact: true }).click();
      await expect(
        other.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
      ).toBeVisible();
      release();
      await expect(page.getByRole('alert')).toContainText('The saved note changed.');
      await expect(old).toHaveValue('Older delayed draft');
      await expect(page.getByRole('alert')).toContainText('Newer confirmed note');
      await page.unroute('**/_serverFn/**');
      await page.getByRole('button', { name: 'Save my draft instead', exact: true }).click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
      ).toBeVisible();
      await other.reload();
      await expect(
        other.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
      ).toHaveValue('Older delayed draft');
    } finally {
      release();
      await other.close();
    }
  });

  test('preparation: B cannot write A notes, checks or XP using direct server requests', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await openPreparation(page);
    await page
      .getByRole('textbox', { name: 'Notes to yourself', exact: true })
      .fill('Private A note');
    const notesRequest = page.waitForRequest(isNotes);
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    const note = await notesRequest;
    await expect(
      page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
    ).toBeVisible();
    const checkRequest = page.waitForRequest(isCheck);
    await page.getByRole('checkbox', { name: 'Review official requirements', exact: true }).click();
    const check = await checkRequest;
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeChecked();
    const other = await browser.newContext({
      baseURL: new URL(page.url()).origin,
      locale: 'en-GB',
      timezoneId: 'Asia/Jakarta',
    });
    try {
      const b = await other.newPage();
      await login(b, studentB!);
      const sessionId = await currentSessionId(b);
      expect(sessionId).toBeTruthy();
      for (const request of [note, check]) {
        const body = decodeServerFnRequest(request.postData()!);
        body.data.initiatingSessionId = sessionId;
        const response = await other.request.post(request.url(), {
          data: await encodeServerFnRequest(body),
          headers: {
            'content-type': 'application/json',
            'x-tsr-serverfn': 'true',
            origin: new URL(b.url()).origin,
          },
        });
        expect(response.status()).toBe(404);
        expect(response.headers()['cache-control']).toContain('private');
        expect(response.headers()['cache-control']).toContain('no-store');
        expect(await response.text()).not.toContain('Private A note');
        body.data.points = 100;
        body.data.studentId = 'forged';
        const forged = await other.request.post(request.url(), {
          data: await encodeServerFnRequest(body),
          headers: {
            'content-type': 'application/json',
            'x-tsr-serverfn': 'true',
            origin: new URL(b.url()).origin,
          },
        });
        expect((await readServerFnError(forged)).message.includes('unrecognized_keys')).toBe(true);
        expect(forged.headers()['cache-control']).toContain('private');
        expect(forged.headers()['cache-control']).toContain('no-store');
        expect(await forged.text()).not.toContain('Private A note');
      }
      await plans(b);
      await assertEmpty(b);
      await expect(b.getByRole('button', { name: /0 XP/ })).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
      ).toHaveValue('Private A note');
      await expect(
        page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
      ).toBeChecked();
    } finally {
      await other.close();
    }
  });

  for (const phase of ['before-send', 'after-response']) {
    test(
      'preparation: A note response cannot enter B account or cache: ' + phase,
      async ({ page, context, studentA, studentB }) => {
        await login(page, studentA!);
        await openPreparation(page);
        await page
          .getByRole('textbox', { name: 'Notes to yourself', exact: true })
          .fill('A private late note');
        const timeOrigin = await page.evaluate(() => performance.timeOrigin);
        let release!: () => void;
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        let reached!: () => void;
        const intercepted = new Promise<void>((resolve) => {
          reached = resolve;
        });
        let writes = 0;
        page.on('request', (request) => {
          if (isNotes(request)) writes++;
        });
        await page.route('**/_serverFn/**', async (route) => {
          if (!isNotes(route.request())) return route.continue();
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
          await page.getByRole('button', { name: 'Save notes', exact: true }).click();
          await intercepted;
          await page.getByRole('button', { name: 'Done for now', exact: true }).click();
          await expect(page.getByRole('dialog')).toHaveCount(0);
          const count = page
            .getByRole('link', { name: 'Plans', exact: true })
            .locator('[data-slot=badge]');
          await expect(count).toHaveText('1');
          await signOut(page);
          await expect(count).toHaveCount(0);
          await sameDocumentLogin(page, studentB!);
          expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
          const completed = page.waitForResponse((response) => isNotes(response.request()));
          release();
          const response = await completed;
          expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
          expect(await response.finished()).toBeNull();
          expect((await response.body()).length).toBeGreaterThan(0);
          await plans(page);
          await assertEmpty(page);
          await expect(count).toHaveCount(0);
          expect(await page.content()).not.toContain('A private late note');
          await expect(page.getByRole('button', { name: /0 XP/ })).toBeVisible();
          await context.setOffline(true);
          await context.setOffline(false);
          await page.reload();
          await assertEmpty(page);
          expect(writes).toBe(1);
          if (phase === 'after-response') {
            await page.unrouteAll({ behavior: 'wait' });
            await signOut(page);
            await login(page, studentA);
            await plans(page);
            await page.getByRole('link', { name: 'Open plan', exact: true }).click();
            await expect(
              page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
            ).toHaveValue('A private late note');
          }
        } finally {
          release();
        }
      },
    );
  }

  test('expired mock session rejects notes and preparation writes without changing saved work', async ({
    page,
    context,
    studentA,
    accounts,
  }) => {
    await login(page, studentA);
    const readPromise = page.waitForRequest(
      (request) =>
        request.method() === 'GET' &&
        request.url().includes('/_serverFn/') &&
        decodeURIComponent(request.url()).includes('planId'),
    );
    await openPreparation(page);
    const read = await readPromise;
    await page
      .getByRole('textbox', { name: 'Notes to yourself', exact: true })
      .fill('Keep confirmed work after expiry');
    const notesPromise = page.waitForRequest(isNotes);
    await page.getByRole('button', { name: 'Save notes', exact: true }).click();
    const notes = await notesPromise;
    await expect(
      page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
    ).toBeVisible();
    const checkPromise = page.waitForRequest(isCheck);
    const requirements = page.getByRole('checkbox', {
      name: 'Review official requirements',
      exact: true,
    });
    await requirements.click();
    const check = await checkPromise;
    await expect(requirements).toBeEnabled();
    await expect(requirements).toBeChecked();
    const session = await currentSessionId(page);
    expect(session).toBeTruthy();
    await accounts.revokeSession(session!);
    const headers = {
      'x-tsr-serverfn': 'true',
      'content-type': 'application/json',
      origin: new URL(page.url()).origin,
    };
    expect((await context.request.get(read.url(), { headers })).status()).toBe(401);
    for (const request of [notes, check]) {
      const body = decodeServerFnRequest(request.postData()!);
      Object.assign(
        body.data,
        isNotes(request) ? { notes: 'Expired overwrite' } : { checked: false },
      );
      const response = await context.request.post(request.url(), {
        headers,
        data: await encodeServerFnRequest(body),
      });
      expect(response.status()).toBe(401);
      expect(response.headers()['cache-control']).toContain('private');
      expect(response.headers()['cache-control']).toContain('no-store');
      expect((await readServerFnError(response)).message).toBe('Sign in required');
    }
    await page.reload();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveCount(
      0,
    );
    expect(await page.content()).not.toContain('Keep confirmed work after expiry');
    await login(page, studentA);
    await plans(page);
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue(
      'Keep confirmed work after expiry',
    );
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeChecked();
  });

  test('preparation: reward motion follows confirmed writes; app reduced motion retains feedback', async ({
    page,
    studentA,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await login(page, studentA!);
    await openPreparation(page);
    await page.getByRole('checkbox', { name: 'Review official requirements', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeChecked();
    await expect(page.getByRole('status').filter({ hasText: '+25 XP' })).toBeVisible();
    const pieces = page.locator('.plan-confetti');
    await expect(pieces).toHaveCount(18);
    expect(
      await pieces.first().evaluate((el) => ({
        duration: getComputedStyle(el).animationDuration,
        easing: getComputedStyle(el).animationTimingFunction,
        name: getComputedStyle(el).animationName,
      })),
    ).toEqual({ duration: '1s', easing: 'ease-out', name: 'plan-confetti' });
    const path = new URL(page.url()).pathname;
    await setMotionCookie(page, 'off');
    await page.goto(path + '?lang=en');
    await page.getByRole('checkbox', { name: 'CV or activity record ready', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '+10 XP' })).toBeVisible();
    expect(
      await page
        .locator('.plan-confetti')
        .evaluateAll((elements) => elements.every((el) => getComputedStyle(el).display === 'none')),
    ).toBe(true);
    await expect(
      page.getByRole('checkbox', { name: 'CV or activity record ready', exact: true }),
    ).toBeChecked();
  });
});
