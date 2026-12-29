import { setMotionCookie } from './fixtures/motion';
import type { Page, Request } from '@playwright/test';
import { expect } from '@playwright/test';
import {
  test,
  signInStudent,
  currentSessionId,
  signOutStudent as signOut,
} from './fixtures/clerk-mock/fixtures';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const profileWrite = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"countries"'));
const preferencesWrite = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"reducedMotion"'));

test.use({ trace: 'off' });

test.describe('mock Clerk study goals with local D1', () => {
  async function login(page: Page, student: string, link = 'My plans') {
    await signInStudent(page, student, 'en', '/explore?lang=en');
    await expect(page.getByRole('link', { name: link, exact: true })).toBeVisible();
  }
  test('first mock Clerk login and reload ignore obsolete language choices and retain motion', async ({
    page,
    studentA,
  }) => {
    await setMotionCookie(page, 'off');
    await signInStudent(page, studentA, 'en', '/explore?lang=id');
    await page.getByRole('link', { name: 'My plans', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await setMotionCookie(page, 'off');
    await page.goto('/settings?lang=id');
    await expect(page.getByRole('checkbox', { name: /^Reduce motion\b/ })).toBeChecked();
    await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' }),
    ).toBeVisible();
    await setMotionCookie(page, 'on');
    await page.goto('/settings?lang=id');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
  });
  async function fillProfile(page: Page, name = 'Maya') {
    await page.goto('/profile?lang=en');
    await page.getByRole('textbox', { name: 'Preferred name', exact: true }).fill(name);
    await page.getByRole('combobox', { name: 'Degree level', exact: true }).selectOption('S2');
    await page
      .getByRole('combobox', { name: 'Field of interest', exact: true })
      .selectOption('Teknologi & data');
    await page.getByText('Choose destinations', { exact: false }).click();
    await page.getByRole('checkbox', { name: 'Japan', exact: true }).check();
    await page.getByRole('checkbox', { name: 'Canada', exact: true }).check();
  }
  const confirmed = (page: Page) =>
    expect(
      page.getByRole('status').filter({ hasText: 'Profile saved on the server.' }),
    ).toBeVisible();
  for (const lang of ['en'])
    for (const width of [390, 1440])
      test(
        'profile, Home hero, language and app/device motion: ' + width + '-' + lang,
        async ({ page, studentA }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await login(page, studentA!);
          await fillProfile(page);
          await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
          await page.getByRole('button', { name: 'Save profile', exact: true }).focus();
          await page.keyboard.press('Enter');
          await confirmed(page);
          await expect(
            page.getByRole('button', { name: 'Save profile', exact: true }),
          ).toBeFocused();
          await page.goto('/settings?lang=en');
          await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).check();
          await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
          await expect(page.locator('html')).toHaveAttribute('lang', lang);
          await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
          await expect(
            page.getByRole('status').filter({ hasText: 'Preferences saved on the server.' }),
          ).toBeVisible();
          await page.goto('/profile?lang=' + lang);
          await expect(
            page.getByRole('combobox', { name: 'Degree level', exact: true }).locator('../..'),
          ).toHaveScreenshot(['reference', 'home', `${width}-${lang}-profile-controls.png`]);
          await page.goto('/settings?lang=' + lang);
          await expect(
            page.getByRole('checkbox', { name: /^Reduce motion\b/ }).locator('..'),
          ).toHaveScreenshot(['english', 'home', `${width}-${lang}-settings-controls.png`]);
          await page.goto('/?lang=' + lang);
          await expect(
            page
              .getByText('Welcome, Maya.', { exact: true })
              .or(page.getByText('Selamat datang, Maya.', { exact: true })),
          ).toBeVisible();
          await expect(
            page.getByRole('region', { name: 'Journey passport', exact: true }),
          ).toContainText('30 XP');
          await expect(page.locator('.home-hero')).toHaveScreenshot([
            'reference',
            'home',
            `${width}-${lang}-goals-hero.png`,
          ]);
          await page.reload();
          await expect(page.locator('html')).toHaveAttribute('lang', lang);
          await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
          await page.emulateMedia({ reducedMotion: 'no-preference' });
          const greet = page.getByRole('button', { name: 'Say hello to Majo', exact: true });
          await greet.click();
          expect(await greet.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
          expect(
            await page.evaluate(() => localStorage.getItem('nextmajor_journey_v7')),
          ).toBeNull();
        },
      );
  for (const lang of ['en'])
    for (const width of [390, 1440])
      test(`whole retained private Home agenda Passport and Plans ${width}-${lang}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA!);
        await fillProfile(page);
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        await page.getByRole('button', { name: 'Save profile', exact: true }).click();
        await confirmed(page);
        await page.goto('/explore?lang=en');
        await page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true }).click();
        await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
        await page
          .getByRole('button', { name: 'Open plan Chevening Scholarship', exact: true })
          .click();
        await page
          .getByRole('checkbox', { name: 'Review official requirements', exact: true })
          .click();
        await expect(
          page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
        ).toBeEnabled();
        await expect(
          page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
        ).toBeChecked();
        await page
          .getByLabel('Personal preparation target', { exact: true })
          .and(page.locator('input'))
          .fill('2026-07-15');
        await expect(page.getByRole('status').filter({ hasText: 'Target updated' })).toBeVisible();
        const planPath = new URL(page.url()).pathname;
        await page.goto('/?lang=' + lang);
        await expect(
          page.getByRole('heading', { name: 'Your upcoming targets', exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole('region', { name: 'Journey passport', exact: true }),
        ).toContainText('70 XP');
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByRole('main')).toHaveScreenshot([
          width === 390 ? 'english' : 'reference',
          'retained',
          `${width}-${lang}-planned-home.png`,
        ]);
        await expect(
          page
            .getByRole('heading', { name: 'Your upcoming targets', exact: true })
            .locator('..')
            .locator('..')
            .locator('..'),
        ).toHaveScreenshot(['reference', 'retained', `${width}-${lang}-planned-agenda.png`]);
        await expect(
          page.getByRole('link').filter({ hasText: 'Choose opportunities' }),
        ).toHaveAttribute('href', /\/explore/);
        for (const stage of ['Prepare applications', 'Record submission'])
          await expect(page.getByRole('link').filter({ hasText: stage })).toHaveAttribute(
            'href',
            new RegExp(planPath),
          );
        await page
          .getByRole('button', { name: 'Guide', exact: true })
          .filter({ visible: true })
          .click();
        await expect(
          page.getByRole('dialog').getByRole('link', { name: 'Continue journey', exact: true }),
        ).toHaveAttribute('href', new RegExp(planPath));
        await page.keyboard.press('Escape');
        await page.setViewportSize({ width, height: 2400 });
        await page.getByRole('button', { name: 'View achievements', exact: true }).click();
        await expect(page.getByRole('dialog')).toContainText('1/5');
        await expect(page.locator('.catalog-modal-body')).toHaveScreenshot([
          'reference',
          'retained',
          `${width}-${lang}-planned-passport.png`,
        ]);
        await page.keyboard.press('Escape');
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/plans?lang=' + lang);
        await expect(page.getByRole('article')).toHaveCount(1);
        await expect(page.getByRole('region', { name: /My personal tasks/ })).toContainText(
          'One small task for your next step.',
        );
        // The original same-document Plans capture starts at the workspace, not its outer margin.
        await page.locator('.workspace').evaluate((element) =>
          window.scrollTo({
            top: element.getBoundingClientRect().top + scrollY,
            behavior: 'instant',
          }),
        );
        await expect(page.getByRole('main')).toHaveScreenshot([
          width === 390 ? 'english' : 'reference',
          'retained',
          `${width}-${lang}-planned-plans.png`,
        ]);
        await expect(page.locator('.catalog-header')).toHaveScreenshot([
          'reference',
          'retained',
          `${width}-${lang}-planned-header.png`,
        ]);
        await expect(page.getByRole('main').locator('footer').last()).toHaveScreenshot([
          'reference',
          'retained',
          `${width}-${lang}-planned-footer.png`,
        ]);
        await expect(
          page.getByRole('button', { name: 'Download personal calendar', exact: true }),
        ).toBeVisible();
        await page.getByRole('button', { name: 'Add plan', exact: true }).click();
        await expect(page.getByRole('dialog')).toContainText('Find in the catalog');
        await expect(page.getByRole('dialog')).toContainText('Add your own opportunity');
      });

  test('signed-in Home keeps the saved journey while public Catalog stalls, fails, and recovers', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await fillProfile(page);
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    await setMotionCookie(page, 'off');
    await page.goto('/explore');
    await page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    // Destinations are bundled. Hold an actual public detail request in another tab.
    const explore = await page.context().newPage();
    await explore.goto('/explore?q=MEXT');
    const path = '**/assets/catalog/v1/*/mext.json';
    await explore.route(
      path,
      async (route) => {
        await gate;
        await route.abort('failed');
      },
      { times: 1 },
    );
    const pending = explore.waitForRequest(path);
    await explore.getByRole('button', { name: 'View details', exact: true }).click();
    await pending;
    try {
      await page.getByRole('link', { name: 'My journey', exact: true }).click();
      await expect(page.getByText('Welcome, Maya.', { exact: true })).toBeVisible();
      await expect(
        page.getByRole('region', { name: 'Journey passport', exact: true }),
      ).toContainText('30 XP');
      const review = page.getByRole('link', { name: 'Review requirements', exact: true });
      const japan = page.getByRole('link', { name: /Japan.*opportunities to explore/ });
      await expect(review).toBeVisible();
      await expect(japan).toBeVisible();
      release();
      await expect(explore.getByRole('alert')).toContainText('Could not load opportunities.');
      await expect(review).toBeVisible();
      await page.reload();
      await expect(page.getByText('Welcome, Maya.', { exact: true })).toBeVisible();
      await expect(japan).toBeVisible();
      await expect(review).toBeVisible();
      await explore.getByRole('button', { name: 'Try again' }).click();
      await expect(
        explore.getByRole('dialog').getByRole('link', { name: 'Official website', exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('alert')).toHaveCount(0);
      await review.click();
      await expect(
        page.getByRole('heading', { name: 'Chevening Scholarship', exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'Chevening Scholarship', exact: true }),
      ).toBeVisible();
    } finally {
      release();
      await explore.close();
    }
  });

  test('Home updates its next step and target action across local midnight without remounting', async ({
    page,
    studentA,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-07-01T12:00:00Z') });
    await login(page, studentA);
    await fillProfile(page);
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    await page.goto('/explore?lang=en');
    await page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page
      .getByRole('button', { name: 'Open plan Chevening Scholarship', exact: true })
      .click();
    await page
      .getByLabel('Personal preparation target', { exact: true })
      .and(page.locator('input'))
      .fill('2026-07-01');
    await expect(page.getByRole('status').filter({ hasText: 'Target updated' })).toBeVisible();
    const midnight = await page.evaluate(() => new Date(2026, 6, 2).getTime());
    await page.goto('/?lang=en');
    const hero = page.locator('.home-hero');
    const agenda = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Your upcoming targets', exact: true }) });
    await expect(
      hero.getByRole('link', { name: 'Review requirements', exact: true }),
    ).toBeVisible();
    await expect(agenda.getByRole('link', { name: 'Continue', exact: true })).toBeVisible();
    await page.clock.pauseAt(midnight - 60_000);
    await page.clock.runFor(60_001);
    await page.getByRole('button', { name: 'Say hello to Majo', exact: true }).click();
    await expect(hero.getByRole('link', { name: 'Review target', exact: true })).toBeVisible();
    await expect(agenda.getByRole('link', { name: 'Review target', exact: true })).toBeVisible();
    await expect(
      hero.getByRole('heading', { name: 'Let’s adjust your next step.', exact: true }),
    ).toBeVisible();
  });
  test('Home does not replace a failed private journey with public empty progress', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await page.route('**/_serverFn/**', (route) => route.abort('failed'));
    await setMotionCookie(page, 'off');
    await page.goto('/');
    await expect(
      page.getByRole('alert').filter({ hasText: 'Could not load your journey.' }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Journey passport', exact: true })).toHaveCount(
      0,
    );
  });

  test('duplicate saves and stale edits keep one award; another mock Clerk session loads confirmed goals', async ({
    page,
    browser,
    studentA,
  }) => {
    await login(page, studentA!);
    await fillProfile(page);
    const requestPromise = page.waitForRequest(profileWrite);
    const responsePromise = page.waitForResponse((response) => profileWrite(response.request()));
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    const request = await requestPromise;
    const response = await responsePromise;
    expect(response.headers()['cache-control']).toContain('private');
    expect(response.headers()['cache-control']).toContain('no-store');
    for (const duplicate of await Promise.all(
      [1, 2].map(() =>
        page.request.post(request.url(), { data: request.postData()!, headers: request.headers() }),
      ),
    ))
      expect(duplicate.ok()).toBe(true);
    const context = await browser.newContext();
    try {
      const other = await context.newPage();
      await login(other, studentA, 'Continue');
      expect(await currentSessionId(other)).not.toBe(await currentSessionId(page));
      await other.goto('/profile?lang=en');
      await expect(other.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        'Maya',
      );
      await other
        .getByRole('textbox', { name: 'Preferred name', exact: true })
        .fill('Confirmed newer');
      await other.getByRole('button', { name: 'Save profile', exact: true }).click();
      await confirmed(other);
      await page
        .getByRole('textbox', { name: 'Preferred name', exact: true })
        .fill('Older local draft');
      await page.getByRole('button', { name: 'Save profile', exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('changed in another session');
      await expect(page.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        'Older local draft',
      );
      await page.getByRole('button', { name: 'Discard changes', exact: true }).click();
      await expect(page.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        'Confirmed newer',
      );
      await page.goto('/?lang=en');
      await expect(
        page.getByRole('region', { name: 'Journey passport', exact: true }),
      ).toContainText('30 XP');
    } finally {
      await context.close();
    }
  });
  test('Home follows the current Plan and shared preparation awards after confirmation', async ({
    page,
    studentA,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await login(page, studentA!);
    await fillProfile(page);
    await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    await page.goto('/explore?lang=en');
    await expect(page.getByRole('article').first()).toContainText('Your preferred destination');
    await page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.goto('/?lang=en');
    await expect(
      page.getByRole('heading', {
        name: 'Understand the requirements. Make an informed choice.',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator('.home-hero')).toHaveScreenshot([
      'reference',
      'home',
      '1440-en-saved-hero.png',
    ]);
    await page.getByRole('link', { name: 'Review requirements', exact: true }).click();
    const planPath = new URL(page.url()).pathname;
    await page.getByRole('checkbox', { name: 'Review official requirements', exact: true }).click();
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
    ).toBeChecked();
    await page.goto('/?lang=en');
    await expect(
      page.getByRole('heading', { name: 'A little more prepared, every day.', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Journey passport', exact: true })).toContainText(
      '55 XP',
    );
    await expect(page.locator('.home-hero')).toHaveScreenshot([
      'reference',
      'home',
      '1440-en-reviewed-hero.png',
    ]);
    await page.goto(planPath + '?lang=en');
    for (const name of [
      'CV or activity record ready',
      'Academic documents ready',
      'Essay or study plan ready',
      'Additional documents reviewed',
    ]) {
      const checkbox = page.getByRole('checkbox', { name, exact: true });
      await checkbox.click();
      await expect(checkbox).toBeEnabled();
      await expect(checkbox).toBeChecked();
    }
    await page.goto('/?lang=en');
    await expect(
      page.getByRole('heading', { name: 'Your preparation is ready for a date.', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Journey passport', exact: true })).toContainText(
      '95 XP',
    );
    await expect(page.locator('.home-hero')).toHaveScreenshot([
      'reference',
      'home',
      '1440-en-ready-hero.png',
    ]);
  });
  for (const lang of ['en'])
    test(`Home submission next action opens the submitted filter ${lang}`, async ({
      page,
      studentA,
    }) => {
      await signInStudent(page, studentA, lang, '/explore?lang=' + lang);
      await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
      await expect(page.getByRole('link', { name: 'My plans', exact: true })).toBeVisible();
      await page
        .getByRole('button', { name: 'Save ' + 'Chevening Scholarship', exact: true })
        .click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
      await page
        .getByRole('button', { name: 'Open plan ' + 'Chevening Scholarship', exact: true })
        .click();
      await page.getByRole('button', { name: 'Record submission', exact: true }).click();
      await page
        .getByLabel('Date you submitted the application', { exact: true })
        .fill('2026-07-01');
      await page
        .getByRole('checkbox', {
          name: /^I have submitted my application through the official portal\./,
        })
        .check();
      await page.getByRole('button', { name: 'Save submission', exact: true }).click();
      await expect(
        page.getByRole('button', { name: 'Correct submission status', exact: true }),
      ).toBeVisible();
      await page.goto('/?lang=' + lang);
      await page.getByRole('link', { name: 'View submissions', exact: true }).click();
      await expect(page).toHaveURL(/\/plans\?.*status=submitted/);
      await expect(
        page
          .getByRole('group', { name: 'Plan status', exact: true })
          .getByRole('button', { name: 'Submitted', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('article').getByRole('link', { name: 'Open plan', exact: true }).click();
      await page.getByRole('button', { name: 'Done for now', exact: true }).click();
      await expect(
        page
          .getByRole('group', { name: 'Plan status', exact: true })
          .getByRole('button', { name: 'Submitted', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

  test('failed profile save retains the draft and confirmed Home values until retry succeeds', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await fillProfile(page);
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    await page.getByRole('textbox', { name: 'Preferred name', exact: true }).fill('Keep unsaved');
    await page.route('**/_serverFn/**', (route) =>
      profileWrite(route.request()) ? route.abort('failed') : route.continue(),
    );
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Your draft is kept');
    await expect(page.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
      'Keep unsaved',
    );
    const home = await context.newPage();
    try {
      await home.goto('/?lang=en');
      await expect(home.getByText('Welcome, Maya.', { exact: true })).toBeVisible();
    } finally {
      await home.close();
    }
    await page.unrouteAll({ behavior: 'wait' });
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
      'Keep unsaved',
    );
  });
  test('anonymous and B cannot replay A goals or inject an owner; account changes remove A from the page', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await fillProfile(page, 'Private A');
    const captured = page.waitForRequest(profileWrite);
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await confirmed(page);
    const request = await captured;
    const b = await browser.newContext();
    const guest = await browser.newContext();
    try {
      expect(
        (
          await guest.request.post(request.url(), {
            data: request.postData()!,
            headers: {
              'content-type': 'application/json',
              'x-tsr-serverfn': 'true',
              origin: new URL(page.url()).origin,
            },
          })
        ).ok(),
      ).toBe(false);
      const other = await b.newPage();
      await login(other, studentB!);
      await other.goto('/profile?lang=en');
      await expect(other.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        '',
      );
      const headers = Object.fromEntries(
        Object.entries(request.headers()).filter(
          ([name]) => name !== 'cookie' && name !== 'authorization',
        ),
      );
      const replay = await b.request.post(request.url(), { data: request.postData()!, headers });
      expect(replay.ok()).toBe(false);
      expect(await replay.text()).not.toContain('Private A');
      const body = decodeServerFnRequest(request.postData()!);
      body.data.initiatingSessionId = await currentSessionId(other);
      expect(body.data.initiatingSessionId).toBeTruthy();
      body.data.studentId = 'forged-owner';
      const forged = await b.request.post(request.url(), {
        data: await encodeServerFnRequest(body),
        headers,
      });
      expect((await readServerFnError(forged)).message.includes('unrecognized_keys')).toBe(true);
      expect(forged.headers()['cache-control']).toContain('private');
      expect(forged.headers()['cache-control']).toContain('no-store');
      expect(await forged.text()).not.toContain('Private A');
      await other.reload();
      await expect(other.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        '',
      );
      await page.reload();
      await expect(page.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        'Private A',
      );
      await expect(page.getByRole('combobox', { name: 'Degree level', exact: true })).toHaveValue(
        'S2',
      );
      await expect(
        page.getByRole('combobox', { name: 'Field of interest', exact: true }),
      ).toHaveValue('Teknologi & data');
      await page.getByText('Choose destinations', { exact: false }).click();
      await expect(page.getByRole('checkbox', { name: 'Japan', exact: true })).toBeChecked();
      await expect(page.getByRole('checkbox', { name: 'Canada', exact: true })).toBeChecked();
      await signOut(page);
      await login(page, studentB!);
      await page.goto('/profile?lang=en');
      await expect(page.getByRole('textbox', { name: 'Preferred name', exact: true })).toHaveValue(
        '',
      );
      await expect(page.getByRole('main')).not.toContainText('Private A');
    } finally {
      await b.close();
      await guest.close();
    }
  });
  for (const kind of ['profile', 'preferences'])
    for (const phase of ['before-send', 'after-response'])
      test(
        'pending ' + kind + ' stays bound to A across B sign-in: ' + phase,
        async ({ page, studentA, studentB }) => {
          await login(page, studentA!);
          if (kind === 'profile') await fillProfile(page, 'Pending A');
          else {
            await page.goto('/settings?lang=en');
            await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).check();
          }
          const documentOrigin = await page.evaluate(() => performance.timeOrigin);
          const write = kind === 'profile' ? profileWrite : preferencesWrite;
          const session = await currentSessionId(page);
          expect(session).toBeTruthy();
          let release!: () => void;
          const gate = new Promise<void>((resolve) => {
            release = resolve;
          });
          let reached!: () => void;
          const started = new Promise<void>((resolve) => {
            reached = resolve;
          });
          await page.route('**/_serverFn/**', async (route) => {
            // Opening the account menu refetches A's saved preferences. Hold that read with the pending save.
            if (
              kind === 'preferences' &&
              phase === 'after-response' &&
              route.request().method() === 'GET' &&
              route.request().url().includes(session!)
            )
              await gate;
            if (!write(route.request())) {
              await route.continue();
              return;
            }
            const response = phase === 'after-response' ? await route.fetch() : null;
            reached();
            await gate;
            if (response) await route.fulfill({ response });
            else await route.continue();
          });
          try {
            await page
              .getByRole('button', {
                name: kind === 'profile' ? 'Save profile' : 'Save preferences',
                exact: true,
              })
              .click();
            await started;
            if (kind === 'profile') {
              await expect(
                page.getByRole('checkbox', { name: 'Japan', exact: true }),
              ).toBeDisabled();
              await expect(
                page.getByRole('checkbox', { name: 'Canada', exact: true }),
              ).toBeDisabled();
            }
            await signOut(page);
            await signInStudent(page, studentB);
            expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
            const completed = page.waitForResponse((response) => write(response.request()));
            release();
            const response = await completed;
            expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
            expect(await response.finished()).toBeNull();
            expect((await response.body()).length).toBeGreaterThan(0);
            await page.unrouteAll({ behavior: 'wait' });
            expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentOrigin);
            await expect(page.getByRole('main')).not.toContainText('Pending A');
            await expect(
              page.getByRole('status').filter({
                hasText: /Profile saved on the server\.|Preferences saved on the server\./,
              }),
            ).toHaveCount(0);
            await page.goto('/profile?lang=en');
            await expect(
              page.getByRole('textbox', { name: 'Preferred name', exact: true }),
            ).toHaveValue('');
            await expect(page.getByRole('main')).not.toContainText('Pending A');
            await expect(
              page.getByRole('status').filter({ hasText: 'Profile saved on the server.' }),
            ).toHaveCount(0);
            await page.reload();
            await expect(
              page.getByRole('textbox', { name: 'Preferred name', exact: true }),
            ).toHaveValue('');
            await page.goto('/settings?lang=en');
            await expect(
              page.getByRole('checkbox', { name: /^Reduce motion\b/ }),
            ).not.toBeChecked();
            await expect(page.locator('html')).toHaveAttribute('lang', 'en');
            await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
            if (phase === 'after-response') {
              await signOut(page);
              if (kind === 'profile') {
                await login(page, studentA, 'Continue');
                await page.goto('/profile?lang=en');
                await expect(
                  page.getByRole('textbox', { name: 'Preferred name', exact: true }),
                ).toHaveValue('Pending A');
                await page.getByText('Choose destinations', { exact: false }).click();
                await expect(
                  page.getByRole('checkbox', { name: 'Japan', exact: true }),
                ).toBeChecked();
                await expect(
                  page.getByRole('checkbox', { name: 'Canada', exact: true }),
                ).toBeChecked();
              } else {
                await signInStudent(page, studentA, 'id', '/settings?lang=id');
                await expect(
                  page.getByRole('checkbox', { name: /^Reduce motion\b/ }),
                ).toBeChecked();
                await expect(page.locator('body')).toHaveAttribute('data-motion', 'off');
              }
            }
          } finally {
            release();
            await page.unrouteAll({ behavior: 'wait' });
          }
        },
      );
  for (const kind of ['profile', 'preferences'] as const)
    test(`expired Clerk session rejects ${kind} writes and clears private controls`, async ({
      page,
      studentA,
      accounts,
    }) => {
      await login(page, studentA);
      if (kind === 'profile') await fillProfile(page, 'Expiry private profile');
      else await page.goto('/settings?lang=en');
      const write = kind === 'profile' ? profileWrite : preferencesWrite;
      const captured = page.waitForRequest(write);
      await page
        .getByRole('button', {
          name: kind === 'profile' ? 'Save profile' : 'Save preferences',
          exact: true,
        })
        .click();
      await expect(
        page.getByRole('status').filter({
          hasText:
            kind === 'profile'
              ? 'Profile saved on the server.'
              : 'Preferences saved on the server.',
        }),
      ).toBeVisible();
      const request = await captured;
      const session = decodeServerFnRequest(request.postData()!).data.initiatingSessionId;
      await accounts.revokeSession(String(session));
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
      await expect(page.getByRole('main')).not.toContainText('Expiry private profile');
      await expect(
        page.getByRole('button', {
          name: kind === 'profile' ? 'Save profile' : 'Save preferences',
          exact: true,
        }),
      ).toHaveCount(0);
    });

  test('failed preference saves keep choices without applying them or replaying writes on reconnect', async ({
    page,
    context,
    studentA,
  }) => {
    await login(page, studentA!);
    await page.goto('/settings?lang=en');
    await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).check();
    let writes = 0;
    await page.route('**/_serverFn/**', (route) => {
      if (preferencesWrite(route.request())) {
        writes++;
        return route.abort('failed');
      }
      return route.continue();
    });
    await page.getByRole('button', { name: 'Save preferences', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Your choices are kept');
    await expect(page.getByRole('checkbox', { name: /^Reduce motion\b/ })).toBeChecked();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('body')).toHaveAttribute('data-motion', 'on');
    await context.setOffline(true);
    await context.setOffline(false);
    await page.getByRole('checkbox', { name: /^Reduce motion\b/ }).focus();
    expect(writes).toBe(1);
    await page.unrouteAll({ behavior: 'wait' });
    await page.reload();
    await expect(page.getByRole('checkbox', { name: /^Reduce motion\b/ })).not.toBeChecked();
  });
});
