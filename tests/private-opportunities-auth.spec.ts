import type { Page, Request } from '@playwright/test';
import { expect } from '@playwright/test';
import {
  test,
  signInStudent,
  currentSessionId,
  signOutStudent,
} from './fixtures/clerk-mock/fixtures';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';
const isPrivateWrite = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"details"'));
test.use({ trace: 'off' });
test.describe('private Opportunities: mock Clerk sessions and local D1', () => {
  async function login(page: Page, student: string, lang = 'en', sameDocument = false) {
    await signInStudent(page, student, lang, sameDocument ? undefined : '/explore?lang=' + lang);
    await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toBeVisible();
  }
  async function open(page: Page, _lang = 'en') {
    await page.getByRole('button', { name: 'Add it to My plans', exact: true }).click();
    await expect(page.getByRole('form', { name: 'Private opportunity' })).toBeVisible();
  }
  async function fill(page: Page, name = 'My community scholarship') {
    const form = page.getByRole('form');
    await form.locator('[name="name"]').fill(name);
    await form.locator('[name="provider"]').fill('Community');
    await form.locator('[name="url"]').fill('https://example.org/');
    await form.locator('[name="notes"]').fill('Keep my preparation');
  }
  const save = (page: Page, _lang = 'en') =>
    page.getByRole('button', { name: 'Save plan', exact: true });
  async function create(page: Page) {
    await open(page);
    await fill(page);
    await save(page).click();
    await expect(page).toHaveURL(/\/plans\//);
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeVisible();
  }

  for (const lang of ['en'])
    for (const width of [390])
      test(`create/edit/reload with legacy dialog, keyboard and reduced motion ${width}-${lang}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA!, lang);
        // The immutable reference opens this translucent dialog from the Plans chooser.
        await page.getByRole('link', { name: 'Plans', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'My plans', exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Add plan', exact: true }).click();
        await page
          .getByRole('dialog')
          .getByRole('button', { name: /^Add your own opportunity\b/ })
          .click();
        const creation = page.getByRole('dialog', {
          name: 'Add your own opportunity',
          exact: true,
        });
        await expect(creation.getByRole('form', { name: 'Private opportunity' })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(creation).toHaveScreenshot([
          'reference',
          'private',
          `${width}-${lang}-create-dialog.png`,
        ]);
        await fill(page);
        await save(page, lang).focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/plans\//);
        await expect(
          page
            .getByRole('dialog')
            .getByRole('heading', { name: 'My community scholarship', exact: true }),
        ).toBeVisible();
        const edit = page.getByRole('button', { name: 'Edit information', exact: true });
        await edit.focus();
        await page.keyboard.press('Enter');
        const editor = page.getByRole('dialog').last();
        const title = editor.getByRole('heading', { name: 'Edit your opportunity', exact: true });
        await expect(title).toBeFocused();
        await title.blur(); // Still references have no focus ring; keyboard focus is checked above.
        await expect(editor).toHaveScreenshot([
          'reference',
          'private',
          `${width}-${lang}-edit-dialog.png`,
        ]);
        await page.getByRole('form').locator('[name="name"]').fill('Updated <b>plain text</b>');
        await page.getByRole('form').locator('[name="targetDate"]').fill('2027-01-01');
        await save(page, lang).click();
        await expect(
          page
            .getByRole('dialog')
            .getByRole('heading', { name: 'Updated <b>plain text</b>', exact: true }),
        ).toBeVisible();
        await expect(edit).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(title).toBeFocused();
        await expect(editor.locator('[name="name"]')).toHaveValue('Updated <b>plain text</b>');
        await page.reload();
        await expect(
          page
            .getByRole('dialog')
            .getByRole('heading', { name: 'Updated <b>plain text</b>', exact: true }),
        ).toBeVisible();
        await edit.click();
        await expect(page.getByRole('form').locator('[name="targetDate"]')).toHaveValue(
          '2027-01-01',
        );
        await expect(page.getByRole('form').locator('[name="notes"]')).toHaveValue(
          'Keep my preparation',
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        expect(
          await page
            .getByRole('dialog')
            .last()
            .evaluate((el) =>
              el.getAnimations().every((animation) => animation.playState !== 'running'),
            ),
        ).toBe(true);
      });

  test('the Plans chooser closes after a confirmed private creation and opens only the saved Plan', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await page.goto('/plans?lang=en');
    await page.getByRole('button', { name: 'Add plan', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Add your own opportunity/ })
      .click();
    await fill(page, 'From the Plans chooser');
    await save(page).click();
    await expect(page).toHaveURL(/\/plans\//);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(
      page
        .getByRole('dialog')
        .getByRole('heading', { name: 'From the Plans chooser', exact: true }),
    ).toBeFocused();
    await expect(
      page.getByRole('heading', { name: 'Where would you like to start?', exact: true }),
    ).toHaveCount(0);
  });

  test('invalid input and failed saves retain drafts; double writes reopen the same Plan without replay', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await open(page);
    await fill(page);
    const form = page.getByRole('form');
    await form.locator('[name="url"]').fill('javascript:alert(1)');
    await save(page).click();
    await expect(form.locator('[name="url"]')).toBeFocused();
    await expect(form.getByRole('alert')).toBeVisible();
    await form.locator('[name="url"]').fill('');
    let writes = 0;
    await page.route('**/_serverFn/**', (route) => {
      if (!isPrivateWrite(route.request())) return route.continue();
      writes++;
      return route.abort('failed');
    });
    await save(page).click();
    await expect(form.getByRole('alert')).toContainText('Not saved.');
    await expect(form.locator('[name="name"]')).toHaveValue('My community scholarship');
    await context.setOffline(true);
    await context.setOffline(false);
    expect(writes).toBe(1);
    await page.unroute('**/_serverFn/**');
    let captured: Request | undefined;
    page.on('request', (request) => {
      if (isPrivateWrite(request)) captured = request;
    });
    await save(page).dblclick();
    await expect(page).toHaveURL(/\/plans\//);
    const firstURL = page.url();
    for (let i = 0; i < 2; i++) {
      const response = await context.request.post(captured!.url(), {
        data: captured!.postData()!,
        headers: {
          'content-type': 'application/json',
          'x-tsr-serverfn': 'true',
          origin: new URL(page.url()).origin,
        },
      });
      expect(response.ok()).toBe(true);
      expect(response.headers()['cache-control']).toContain('no-store');
    }
    await page.reload();
    expect(page.url()).toBe(firstURL);
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    await expect(page.getByRole('article')).toHaveCount(1);
    await page.getByRole('link', { name: 'Explore', exact: true }).click();
    await page.getByRole('searchbox').fill('My community scholarship');
    await expect(page.getByRole('article')).toHaveCount(0);
  });

  test('lost creation response keeps a corrected retry for review and a versioned edit', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await open(page);
    await fill(page, 'First draft');
    await page.route('**/_serverFn/**', async (route) => {
      if (!isPrivateWrite(route.request())) return route.continue();
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort('failed');
    });
    await save(page).click();
    await expect(page.getByRole('form').getByRole('alert')).toContainText('Not saved.');
    await page.unroute('**/_serverFn/**');
    await fill(page, 'Corrected draft');
    await page.getByRole('form').locator('[name="notes"]').fill('Corrected notes');
    await save(page).click();
    await expect(page.getByRole('form').getByRole('alert')).toContainText(
      'Your draft is still here.',
    );
    await expect(page.getByRole('form').locator('[name="name"]')).toHaveValue('Corrected draft');
    await expect(page.getByRole('form')).toContainText('First draft');
    await page.getByRole('button', { name: 'Reviewed; keep my draft', exact: true }).click();
    await save(page).click();
    await expect(page).toHaveURL(/\/plans\//);
    await expect(
      page.getByRole('dialog').getByRole('heading', { name: 'Corrected draft', exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Notes to yourself', exact: true })).toHaveValue(
      'Corrected notes',
    );
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    await expect(page.getByRole('article')).toHaveCount(1);
  });

  test('another Student cannot read or edit a private Plan, including direct requests', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await create(page);
    const privateURL = page.url();
    await page.getByRole('checkbox', { name: 'Review official requirements', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeChecked();
    await page.getByRole('button', { name: 'Edit information', exact: true }).click();
    await page.getByRole('form').locator('[name="name"]').fill('Private A edited name');
    const sent = page.waitForRequest(isPrivateWrite);
    await save(page).click();
    const request = await sent;
    await expect(
      page.getByRole('dialog').getByRole('heading', { name: 'Private A edited name', exact: true }),
    ).toBeVisible();
    const other = await browser.newContext();
    try {
      const b = await other.newPage();
      await login(b, studentB!);
      const sessionId = await currentSessionId(b);
      expect(Boolean(sessionId)).toBe(true);
      await b.goto(privateURL);
      await expect(b.getByRole('alert')).toContainText('Plan unavailable.');
      expect(await b.content()).not.toContain('Private A edited name');
      await expect.poll(async () => (await currentSessionId(b)) === sessionId).toBe(true);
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
      expect(response.headers()['cache-control']).toContain('no-store');
      expect(await response.text()).not.toContain('Private A edited name');
      await b.goto('/plans?lang=en');
      await expect(b.getByRole('article')).toHaveCount(0);
      await page.reload();
      await expect(
        page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
      ).toBeChecked();
      await expect(
        page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
      ).toHaveValue('Keep my preparation');
    } finally {
      await other.close();
    }
  });

  test('expired mock session cannot change a private Opportunity', async ({
    page,
    context,
    studentA,
    accounts,
  }) => {
    await login(page, studentA);
    await create(page);
    const privateURL = page.url();
    const readRequest = page.waitForRequest(
      (request) =>
        request.method() === 'GET' &&
        request.url().includes('/_serverFn/') &&
        decodeURIComponent(request.url()).includes('planId'),
    );
    await page.reload();
    const read = await readRequest;
    await page.getByRole('button', { name: 'Edit information', exact: true }).click();
    await fill(page, 'Saved before expiry');
    const written = page.waitForRequest(isPrivateWrite);
    await save(page).click();
    const request = await written;
    await expect(
      page.getByRole('dialog').getByRole('heading', { name: 'Saved before expiry', exact: true }),
    ).toBeVisible();
    const body = decodeServerFnRequest<{ initiatingSessionId: string; details: { name: string } }>(
      request.postData()!,
    );
    await accounts.revokeSession(body.data.initiatingSessionId);
    const headers = {
      'content-type': 'application/json',
      'x-tsr-serverfn': 'true',
      origin: new URL(page.url()).origin,
    };
    expect((await context.request.get(read.url(), { headers })).status()).toBe(401);
    body.data.details.name = 'Must not replace my private Opportunity';
    const denied = await context.request.post(request.url(), {
      data: await encodeServerFnRequest(body),
      headers,
    });
    expect(denied.status()).toBe(401);
    expect(denied.headers()['cache-control']).toContain('no-store');
    expect((await readServerFnError(denied)).message).toBe('Sign in required');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
    expect(await page.content()).not.toContain('Saved before expiry');
    await login(page, studentA);
    await page.goto(privateURL);
    await expect(
      page.getByRole('dialog').getByRole('heading', { name: 'Saved before expiry', exact: true }),
    ).toBeVisible();
  });
  test('closing a private editor before confirmation refreshes the same-account Plan without late feedback', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await create(page);
    await page.goto('/plans?lang=en');
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    await page.getByRole('button', { name: 'Edit information', exact: true }).click();
    await page.getByRole('form').locator('[name="name"]').fill('Confirmed after close');
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let reached!: () => void;
    const intercepted = new Promise<void>((resolve) => {
      reached = resolve;
    });
    await page.route('**/_serverFn/**', async (route) => {
      if (!isPrivateWrite(route.request())) return route.continue();
      reached();
      await gate;
      await route.continue();
    });
    try {
      await save(page).click();
      await intercepted;
      await page
        .getByRole('dialog')
        .last()
        .getByRole('button', { name: 'Cancel', exact: true })
        .click();
      await expect(
        page
          .getByRole('dialog')
          .getByRole('heading', { name: 'My community scholarship', exact: true }),
      ).toBeVisible();
      const completed = page.waitForResponse((response) => isPrivateWrite(response.request()));
      release();
      const response = await completed;
      expect(response.status()).toBe(200);
      expect(await response.finished()).toBeNull();
      expect((await response.body()).length).toBeGreaterThan(0);
      await expect(
        page
          .getByRole('dialog')
          .getByRole('heading', { name: 'Confirmed after close', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('form', { name: 'Private opportunity', exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole('status').filter({ hasText: 'Your personal opportunity is saved.' }),
      ).toHaveCount(0);
    } finally {
      release();
      await page.unroute('**/_serverFn/**');
    }
  });

  test('stale private edit keeps its draft and reports a conflict with newer shared notes', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await create(page);
    const other = await context.newPage();
    await other.goto(page.url());
    try {
      await page.getByRole('button', { name: 'Edit information', exact: true }).click();
      await page.getByRole('form').locator('[name="name"]').fill('My unsaved name');
      await other
        .getByRole('textbox', { name: 'Notes to yourself', exact: true })
        .fill('A newer note');
      await other.getByRole('button', { name: 'Save notes', exact: true }).click();
      await expect(
        other.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
      ).toBeVisible();
      await save(page).click();
      await expect(page.getByRole('form').getByRole('alert')).toContainText(
        'Saved information, notes or target changed.',
      );
      await expect(page.getByRole('form').locator('[name="name"]')).toHaveValue('My unsaved name');
      await expect(page.getByRole('form')).toContainText('A newer note');
      await page.getByRole('button', { name: 'Reviewed; keep my draft', exact: true }).click();
      await save(page).click();
      await other.reload();
      await expect(
        other.getByRole('dialog').getByRole('heading', { name: 'My unsaved name', exact: true }),
      ).toBeVisible();
    } finally {
      await other.close();
    }
  });

  for (const phase of ['before-send', 'after-response'])
    test(`pending private create cannot enter another account: ${phase}`, async ({
      page,
      context,
      studentA,
      studentB,
    }) => {
      await login(page, studentA!);
      await open(page);
      await fill(page, 'A private late source');
      const documentOrigin = await page.evaluate(() => performance.timeOrigin);
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let reached!: () => void;
      const intercepted = new Promise<void>((resolve) => {
        reached = resolve;
      });
      await page.route('**/_serverFn/**', async (route) => {
        if (!isPrivateWrite(route.request())) return route.continue();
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
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
        await signOutStudent(page);
        await login(page, studentB!, 'en', true);
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
        const completed = page.waitForResponse((response) => isPrivateWrite(response.request()));
        release();
        const response = await completed;
        expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
        expect(await response.finished()).toBeNull();
        expect((await response.body()).length).toBeGreaterThan(0);
        expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
        await page.getByRole('link', { name: 'Plans', exact: true }).click();
        await expect(page).toHaveURL(/\/plans(?:\?|$)/);
        await expect(page.getByRole('heading', { name: 'My plans', exact: true })).toBeVisible();
        await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
        await expect(page.getByRole('article')).toHaveCount(0);
        expect(await page.content()).not.toContain('A private late source');
        await context.setOffline(true);
        await context.setOffline(false);
        await page.reload();
        await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
        await expect(page.getByRole('article')).toHaveCount(0);
        if (phase === 'after-response') {
          await page.unrouteAll({ behavior: 'wait' });
          await signOutStudent(page);
          await login(page, studentA);
          await page.goto('/plans?lang=en');
          await expect(page.getByRole('article')).toHaveCount(1);
          await expect(page.getByRole('article')).toContainText('A private late source');
        }
      } finally {
        release();
      }
    });
});
