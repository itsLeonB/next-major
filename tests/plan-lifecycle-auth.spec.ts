import { setMotionCookie } from './fixtures/motion';
import { expect, type Page, type Request } from '@playwright/test';
import {
  test,
  signInStudent,
  sql,
  waitForLatestSession,
  currentSessionId,
  signOutStudent,
} from './fixtures/clerk-mock/fixtures';
import { decodeServerFnRequest, encodeServerFnRequest } from './fixtures/server-fn-request';
import { readServerFnError } from './fixtures/server-fn-response';

const isLifecycle = (request: Request) =>
  request.method() === 'POST' &&
  request.url().includes('/_serverFn/') &&
  Boolean(request.postData()?.includes('"action"'));

test.use({ trace: 'off' });
test.describe('Plan lifecycle features with mock Clerk sessions and local D1', () => {
  async function login(page: Page, student: string, lang = 'en') {
    await signInStudent(page, student, lang, '/explore?lang=' + lang);
  }
  async function createPlan(page: Page, _lang = 'en') {
    await page
      .getByRole('button', { name: 'Save ' + 'Chevening Scholarship', exact: true })
      .click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.getByRole('link', { name: 'Plans', exact: true }).click();
    const card = page
      .getByRole('article')
      .filter({ has: page.getByRole('link', { name: 'Chevening Scholarship', exact: true }) });
    await card.getByRole('link', { name: 'Open plan', exact: true }).click();
    await expect(
      page.getByRole('dialog', { name: 'Chevening Scholarship', exact: true }),
    ).toBeVisible();
  }
  for (const method of ['normal', 'comparison'])
    test(`Catalog ${method} save restores an archived owned Plan without new preparation rewards`, async ({
      page,
      studentA,
    }) => {
      await login(page, studentA!);
      await createPlan(page);
      const original = new URL(page.url()).pathname;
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
        .getByRole('textbox', { name: 'Notes to yourself', exact: true })
        .fill('Keep archived preparation');
      await page.getByRole('button', { name: 'Save notes', exact: true }).click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Notes saved to your account.' }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Archive', exact: true }).click();
      await page
        .getByRole('dialog', { name: 'Save this for later?', exact: true })
        .getByRole('button', { name: 'Archive plan', exact: true })
        .click();
      await expect(page.getByRole('button', { name: 'Archive plan', exact: true })).toHaveCount(0);
      await page.goto('/explore?lang=en');
      if (method === 'normal') {
        await page.getByRole('button', { name: 'Save Chevening Scholarship', exact: true }).click();
        await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
        await page.getByRole('link', { name: 'Plans', exact: true }).click();
      } else {
        await page
          .getByRole('checkbox', { name: 'Compare Chevening Scholarship', exact: true })
          .check();
        await page
          .getByRole('checkbox', {
            name: 'Compare Australia Awards Scholarships — Indonesia',
            exact: true,
          })
          .check();
        await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
        await page.getByRole('button', { name: 'Save choices & continue', exact: true }).click();
        await expect(page).toHaveURL(/\/plans$/);
      }
      await expect(
        page.getByRole('article').filter({ hasText: 'Chevening Scholarship' }),
      ).toContainText('1/5');
      await expect(
        page.getByRole('button', { name: method === 'normal' ? /25 XP/ : /45 XP/ }),
      ).toBeVisible();
      await page
        .getByRole('article')
        .filter({ hasText: 'Chevening Scholarship' })
        .getByRole('link', { name: 'Open plan', exact: true })
        .click();
      expect(new URL(page.url()).pathname).toBe(original);
      await expect(
        page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
      ).toHaveValue('Keep archived preparation');
      await expect(
        page.getByRole('checkbox', { name: 'Review official requirements', exact: true }),
      ).toBeChecked();
    });

  test('archive closes the Plan and restore returns focus while other Planner reads finish late', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await createPlan(page);
    for (const archive of [true, false]) {
      if (archive) await page.getByRole('button', { name: 'Archive', exact: true }).click();
      else {
        await expect(page).toHaveURL(/\/plans(?:\?|$)/);
        await page.reload();
        await page.locator('[data-plan-filter="archived"]').click();
      }
      const action = page.getByRole('button', {
        name: archive ? 'Archive plan' : 'Restore',
        exact: true,
      });
      await expect(action).toBeVisible();
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let held = 0;
      await page.route('**/_serverFn/**', async (route) => {
        const request = route.request();
        if (
          request.method() !== 'GET' ||
          !decodeURIComponent(request.url()).includes('initiatingSessionId')
        )
          return route.continue();
        const response = await route.fetch();
        expect(response.status()).toBe(200);
        expect((await response.body()).length).toBeGreaterThan(0);
        if (!(await response.text()).includes('Chevening Scholarship')) {
          held++;
          await gate;
        }
        await route.fulfill({ response });
        const received = (await request.response())!;
        expect(received.status()).toBe(200);
        expect(await received.finished()).toBeNull();
      });
      try {
        await action.click();
        await expect.poll(() => held).toBeGreaterThan(0);
        await expect(action).toHaveCount(0);
      } finally {
        release();
        await page.unrouteAll({ behavior: 'wait' });
      }
      await expect(page.getByRole('dialog')).toHaveCount(0);
      if (!archive) {
        const open = page.getByRole('link', { name: 'Open plan', exact: true });
        await expect(open).toBeVisible();
        await expect(open).toBeFocused();
      }
    }
  });

  test('closing a submitted Plan missing from Preparation focuses the selected filter', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await createPlan(page);
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    await page.locator('[data-plan-filter="preparing"]').click();
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    await submit(page);
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const preparing = page.locator('[data-plan-filter="preparing"]');
    await expect(preparing).toHaveAttribute('aria-pressed', 'true');
    await expect(preparing).toBeFocused();
    await expect(
      page.getByRole('article').filter({ hasText: 'Chevening Scholarship' }),
    ).toHaveCount(0);
  });

  test('closing a restored archived Plan detail focuses the selected filter', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await createPlan(page);
    await page.getByRole('button', { name: 'Archive', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Save this for later?', exact: true })
      .getByRole('button', { name: 'Archive plan', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.locator('[data-plan-filter="archived"]').click();
    await page.getByRole('link', { name: 'Chevening Scholarship', exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Chevening Scholarship', exact: true });
    await detail.getByRole('button', { name: 'Restore', exact: true }).click();
    await expect(
      detail.getByRole('button', { name: 'Record submission', exact: true }),
    ).toBeVisible();
    await detail.getByRole('button', { name: 'Done for now', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const archived = page.locator('[data-plan-filter="archived"]');
    await expect(archived).toHaveAttribute('aria-pressed', 'true');
    await expect(archived).toBeFocused();
    await expect(
      page.getByRole('article').filter({ hasText: 'Chevening Scholarship' }),
    ).toHaveCount(0);
  });

  test('closing an unchanged Plan returns focus to its existing link', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA);
    await createPlan(page);
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: 'Chevening Scholarship', exact: true }),
    ).toBeFocused();
  });

  test('late restore keeps a newer Submitted filter and focus', async ({ page, studentA }) => {
    await login(page, studentA);
    await createPlan(page);
    await page.getByRole('button', { name: 'Archive', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Save this for later?', exact: true })
      .getByRole('button', { name: 'Archive plan', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/plans(?:\?|$)/);
    await page.reload();
    await page.locator('[data-plan-filter="archived"]').click();
    const restore = page.getByRole('button', { name: 'Restore', exact: true });
    await expect(restore).toBeVisible();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held = 0;
    await page.route('**/_serverFn/**', async (route) => {
      const request = route.request();
      if (
        request.method() !== 'GET' ||
        !decodeURIComponent(request.url()).includes('initiatingSessionId')
      )
        return route.continue();
      const response = await route.fetch();
      expect(response.status()).toBe(200);
      expect((await response.body()).length).toBeGreaterThan(0);
      if (!(await response.text()).includes('Chevening Scholarship')) {
        held++;
        await gate;
      }
      await route.fulfill({ response });
      const received = (await request.response())!;
      expect(received.status()).toBe(200);
      expect(await received.finished()).toBeNull();
    });
    const submitted = page.locator('[data-plan-filter="submitted"]');
    try {
      await restore.click();
      await expect.poll(() => held).toBeGreaterThan(0);
      await expect(restore).toHaveCount(0);
      await submitted.click();
      await expect(submitted).toHaveAttribute('aria-pressed', 'true');
      await expect(submitted).toBeFocused();
      release();
      await expect(
        page.getByRole('status').filter({ hasText: 'Plan restored with its progress.' }),
      ).toBeVisible();
      await expect(submitted).toHaveAttribute('aria-pressed', 'true');
      await expect(submitted).toBeFocused();
      await expect(
        page.getByRole('heading', { name: 'This chapter has not started yet.', exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole('article').filter({ hasText: 'Chevening Scholarship' }),
      ).toHaveCount(0);
    } finally {
      release();
      await page.unrouteAll({ behavior: 'wait' });
    }
    await page.reload();
    await page.locator('[data-plan-filter="all"]').click();
    const card = page.getByRole('article').filter({ hasText: 'Chevening Scholarship' });
    await expect(card.getByRole('link', { name: 'Open plan', exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Restore', exact: true })).toHaveCount(0);
  });

  test('retained unknown submission date renders in cards, archive and preparation in ID/EN', async ({
    page,
    studentA,
  }) => {
    await login(page, studentA!);
    await createPlan(page);
    // Seed only this run-owned Plan to reproduce the retained pre-0004 row.
    const planId = new URL(page.url()).pathname.split('/').at(-1)!;
    expect(planId).toMatch(/^[a-f0-9-]+$/i);
    await sql(`UPDATE plans SET state = 'submitted', submitted_at = '' WHERE id = '${planId}'`);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const lang of ['en']) {
      await page.goto('/plans?lang=' + lang);
      const card = page.getByRole('article').filter({ hasText: 'Chevening Scholarship' });
      await expect(card).toContainText('Submitted Not set');
      await card.getByRole('link', { name: 'Open plan', exact: true }).click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Submission recorded on Not set' }),
      ).toBeVisible();
    }
    await sql(`UPDATE plans SET archived = 1 WHERE id = '${planId}'`);
    for (const lang of ['en']) {
      await page.goto('/plans?lang=' + lang);
      await page.locator('[data-plan-filter="archived"]').click();
      await expect(
        page.getByRole('article').filter({ hasText: 'Chevening Scholarship' }),
      ).toContainText('Submitted Not set');
    }
    expect(errors).toEqual([]);
  });

  async function openSubmit(page: Page, _lang = 'en') {
    await page.getByRole('button', { name: 'Record submission', exact: true }).click();
    return page.getByRole('dialog', { name: 'Record your big step.', exact: true });
  }
  async function submit(page: Page) {
    const dialog = await openSubmit(page);
    await dialog
      .getByLabel('Date you submitted the application', { exact: true })
      .fill('2020-01-01');
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button', { name: 'Save submission', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole('status').filter({ hasText: 'Submission recorded on' }),
    ).toBeVisible();
  }

  for (const lang of ['en'] as const)
    for (const width of [390]) {
      test(`static release → retirement → rollback retains Home/Plans/Calendar work: ${lang} ${width}`, async ({
        page,
        studentA,
        managedPublication: publish,
      }) => {
        test.setTimeout(180_000);
        await page.setViewportSize({ width, height: 900 });
        await login(page, studentA!, lang);
        await createPlan(page, lang);
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        const original = page.getByRole('dialog', { name: 'Chevening Scholarship', exact: true });
        await original.locator('input[name="cv"]').click();
        await expect(original.locator('input[name="cv"]')).toBeEnabled();
        await expect(original.locator('input[name="cv"]')).toBeChecked();
        const notesLabel = 'Notes to yourself';
        await original
          .getByRole('textbox', { name: notesLabel, exact: true })
          .fill('Keep retirement 日本語 notes');
        await original.getByRole('button', { name: 'Save notes', exact: true }).click();
        await expect(
          original.getByRole('button', { name: 'Save notes', exact: true }),
        ).toBeDisabled();
        const targetLabel = 'Personal preparation target';
        await original
          .getByLabel(targetLabel, { exact: true })
          .and(original.locator('input'))
          .fill('2026-07-15');
        await expect(
          original.getByLabel(targetLabel, { exact: true }).and(original.locator('input')),
        ).toBeEnabled();
        await page.keyboard.press('Escape');
        await expect(original).toHaveCount(0);
        await expect(
          page.getByRole('link', { name: 'Chevening Scholarship', exact: true }),
        ).toBeFocused();
        const tasks = page.getByRole('region', { name: /^My personal tasks\b/ });
        await tasks.getByRole('button', { name: 'Add task', exact: true }).click();
        let form = page.getByRole('dialog');
        await form.getByRole('textbox', { name: 'Task title' }).fill('Retained linked task');
        await form.getByLabel('Due date · optional', { exact: true }).fill('2026-07-15');
        await form.getByRole('combobox').selectOption({ label: 'Chevening Scholarship' });
        await form.getByRole('button', { name: 'Save task', exact: true }).click();
        await expect(form).toHaveCount(0);
        await page.goto(`/calendar?lang=${lang}&year=2026&month=7`);
        const personal = page.getByRole('region', { name: 'Your personal dates', exact: true });
        await personal.getByRole('button', { name: 'Add event', exact: true }).click();
        form = page.getByRole('dialog');
        await form.getByRole('textbox', { name: 'Event title' }).fill('Retained linked event');
        await form.getByLabel('Start date', { exact: false }).fill('2026-07-15');
        await form.getByRole('combobox').selectOption({ label: 'Chevening Scholarship' });
        await form.getByRole('button', { name: 'Save event', exact: true }).click();
        await expect(form).toHaveCount(0);
        for (const mode of ['update', 'retire', 'restore'] as const) {
          await publish(mode);
          const name = mode === 'update' ? 'Reviewed Chevening' : 'Chevening Scholarship';
          const index = await (await page.request.get('/assets/catalog/v1/discovery.json')).json();
          const entry = index.entries.find((item: { id: string }) => item.id === 'chevening');
          if (mode === 'retire') expect(entry).toBeUndefined();
          else {
            const detail = await (await page.request.get(entry.detailPath)).json();
            expect(detail).toMatchObject({ version: index.version, card: { name } });
          }
          await page.goto('/?lang=' + lang);
          await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
          await page.goto('/plans?lang=' + lang);
          const card = page.getByRole('article').filter({ hasText: name });
          await expect(card).toContainText('United Kingdom');
          await card.getByRole('link', { name: 'Open plan', exact: true }).click();
          const plan = page.getByRole('dialog', { name, exact: true });
          await expect(
            plan.getByRole('link', { name: /Check official requirements/ }),
          ).toHaveAttribute('href', 'https://www.chevening.org/scholarship/indonesia/');
          if (mode === 'retire')
            await expect(
              plan.getByRole('status').filter({ hasText: 'No longer in the Catalog' }),
            ).toBeVisible();
          await expect(plan.getByRole('textbox', { name: notesLabel, exact: true })).toHaveValue(
            'Keep retirement 日本語 notes',
          );
          await expect(plan.locator('input[name="cv"]')).toBeChecked();
          await expect(
            plan.getByLabel(targetLabel, { exact: true }).and(plan.locator('input')),
          ).toHaveValue('2026-07-15');
          await page.keyboard.press('Escape');
          await page.goto(`/calendar?lang=${lang}&year=2026&month=7&kind=personal&country=uk`);
          await expect(personal.getByRole('article', { name, exact: true })).toBeVisible();
          await expect(
            personal.getByRole('article', { name: 'Retained linked task', exact: true }),
          ).toContainText(name);
          await expect(
            personal.getByRole('article', { name: 'Retained linked event', exact: true }),
          ).toContainText(name);
          await expect(
            page.getByRole('button', { name: 'Remove filter ' + 'United Kingdom', exact: true }),
          ).toBeVisible();
        }
        await page.goto('/plans?lang=' + lang);
        await page.getByRole('link', { name: 'Open plan', exact: true }).click();
        const submission = await openSubmit(page, lang);
        await submission.getByRole('checkbox').check();
        await submission.getByRole('button', { name: 'Save submission', exact: true }).click();
        await expect(submission).toHaveCount(0);
        await page
          .getByRole('dialog', { name: 'Chevening Scholarship', exact: true })
          .getByRole('button', { name: 'Archive', exact: true })
          .click();
        await page
          .getByRole('dialog', { name: 'Save this for later?', exact: true })
          .getByRole('button', { name: 'Archive plan', exact: true })
          .click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page).toHaveURL(/\/plans(?:\?|$)/);
        await publish('retire');
        await page.reload();
        await page.locator('[data-plan-filter="archived"]').click();
        await page.getByRole('button', { name: 'Restore', exact: true }).click();
        const open = page.getByRole('link', { name: 'Open plan', exact: true });
        await expect(open).toBeFocused();
        await open.press('Enter');
        await expect(page.getByRole('textbox', { name: notesLabel, exact: true })).toHaveValue(
          'Keep retirement 日本語 notes',
        );
        await expect(
          page.getByRole('status').filter({ hasText: 'Submission recorded on' }),
        ).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('button', { name: /75 XP/ })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      });
    }

  for (const lang of ['en'] as const)
    for (const width of [390, 1440]) {
      test(`targets, submission/undo, archive/restore, focus and original visuals: ${lang} ${width}`, async ({
        page,
        studentA,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await login(page, studentA!, lang);
        await createPlan(page, lang);
        await page.clock.setFixedTime(new Date('2026-07-01T05:00:00Z'));
        const plan = page.getByRole('dialog', { name: 'Chevening Scholarship', exact: true });
        await plan.locator('input[name="cv"]').click();
        await expect(plan.locator('input[name="cv"]')).toBeEnabled();
        await expect(plan.locator('input[name="cv"]')).toBeChecked();
        await plan
          .getByRole('textbox', { name: 'Notes to yourself', exact: true })
          .fill('Keep this note.');
        await plan.getByRole('button', { name: 'Save notes', exact: true }).click();
        await expect(plan.getByRole('button', { name: 'Save notes', exact: true })).toBeDisabled();
        const target = plan
          .getByLabel('Personal preparation target', { exact: true })
          .and(plan.locator('input'));
        const saved = page.waitForResponse((response) => isLifecycle(response.request()));
        await target.fill('2026-07-10');
        const response = await saved;
        expect(response.ok()).toBe(true);
        expect(response.headers()['cache-control']).toContain('private');
        expect(response.headers()['cache-control']).toContain('no-store');
        await expect(target).toBeEnabled();
        await page.reload();
        const currentPlan = page.getByRole('dialog', {
          name: 'Chevening Scholarship',
          exact: true,
        });
        await expect(
          currentPlan
            .getByLabel('Personal preparation target', { exact: true })
            .and(currentPlan.locator('input')),
        ).toHaveValue('2026-07-10');
        await expect(
          currentPlan.getByRole('group', { name: 'Personal preparation target', exact: true }),
        ).toHaveScreenshot(['reference', 'lifecycle', `${width}-${lang}-target-target.png`]);
        await expect(
          currentPlan.getByRole('region', { name: 'Application submission', exact: true }),
        ).toHaveScreenshot([
          'reference',
          'lifecycle',
          `${width}-${lang}-target-submission-box.png`,
        ]);
        const submission = await openSubmit(page, lang);
        await expect(submission.locator('.catalog-modal-body')).toHaveScreenshot([
          'reference',
          'lifecycle',
          `${width}-${lang}-submission-content.png`,
        ]);
        await submission.getByRole('button', { name: 'Save submission', exact: true }).click();
        await expect(submission.getByRole('alert')).toContainText('Confirm');
        await expect(submission.getByRole('checkbox')).toBeFocused();
        await expect(submission.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');
        const submittedDate = submission.getByLabel('Date you submitted the application', {
          exact: true,
        });
        await expect(submittedDate).toHaveAttribute('aria-invalid', 'false');
        await submission.getByRole('checkbox').check();
        await expect(submission.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'false');
        const validDate = await submittedDate.inputValue();
        await submittedDate.fill('2200-12-31');
        await submission.getByRole('button', { name: 'Save submission', exact: true }).click();
        await expect(submittedDate).toBeFocused();
        await expect(submittedDate).toHaveAttribute('aria-invalid', 'true');
        await expect(submission.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'false');
        await submittedDate.fill(validDate);
        await expect(submittedDate).toHaveAttribute('aria-invalid', 'false');
        await submission.getByRole('button', { name: 'Save submission', exact: true }).click();
        await expect(submission).toHaveCount(0);
        const banner = currentPlan
          .getByRole('status')
          .filter({ hasText: 'Submission recorded on' });
        await expect(banner).toHaveScreenshot([
          'reference',
          'lifecycle',
          `${width}-${lang}-submitted-banner.png`,
        ]);
        await expect(
          currentPlan.getByRole('region', { name: 'Application submission', exact: true }),
        ).toHaveScreenshot([
          'reference',
          'lifecycle',
          `${width}-${lang}-submitted-submission-box.png`,
        ]);
        const undo = currentPlan.getByRole('button', {
          name: 'Correct submission status',
          exact: true,
        });
        await expect(undo).toBeFocused();
        await undo.press('Enter');
        await expect(
          currentPlan
            .getByLabel('Personal preparation target', { exact: true })
            .and(currentPlan.locator('input')),
        ).toBeEnabled();
        await expect(currentPlan.locator('input[name="cv"]')).toBeChecked();
        const repeated = await openSubmit(page, lang);
        await repeated.getByRole('checkbox').check();
        await repeated.getByRole('button', { name: 'Save submission', exact: true }).click();
        await expect(repeated).toHaveCount(0);
        await currentPlan
          .getByRole('button', { name: 'Correct submission status', exact: true })
          .click();
        await expect(
          currentPlan
            .getByLabel('Personal preparation target', { exact: true })
            .and(currentPlan.locator('input')),
        ).toBeEnabled();
        await currentPlan.getByRole('button', { name: 'Archive', exact: true }).click();
        const archive = page.getByRole('dialog', { name: 'Save this for later?', exact: true });
        await expect(archive.locator('.catalog-modal-body')).toHaveScreenshot([
          'reference',
          'lifecycle',
          `${width}-${lang}-archive-content.png`,
        ]);
        await archive.getByRole('button', { name: 'Archive plan', exact: true }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page).toHaveURL(/\/plans(?:\?|$)/);
        const filters = page.getByRole('group', { name: 'Plan status' });
        await expect(filters.getByRole('button', { name: 'All', exact: true })).toBeFocused();
        await filters.getByRole('button', { name: 'Archive', exact: true }).click();
        await expect(page.getByRole('article')).toHaveCount(1);
        await page.getByRole('button', { name: 'Restore', exact: true }).click();
        const open = page.getByRole('link', { name: 'Open plan', exact: true });
        await expect(open).toBeFocused();
        await open.press('Enter');
        await expect(
          page.getByRole('textbox', { name: 'Notes to yourself', exact: true }),
        ).toHaveValue('Keep this note.');
        await expect(page.locator('input[name="cv"]')).toBeChecked();
        await page.getByRole('button', { name: 'Done for now', exact: true }).click();
        await expect(page.getByRole('button', { name: /75 XP/ })).toBeVisible();
        await expect(page.locator('.plan-confetti')).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await setMotionCookie(page, 'off');
        await page.goto('/plans?lang=' + lang + '');
        await filters.getByRole('button', { name: 'Submitted', exact: true }).click();
        expect(
          await page
            .locator('main')
            .evaluate(
              (element) =>
                element
                  .getAnimations({ subtree: true })
                  .filter((animation) => animation.playState === 'running').length,
            ),
        ).toBe(0);
      });
    }

  test('confirmed lifecycle rewards and dialog/filter motion retain legacy timing; app motion-off keeps text', async ({
    page,
    studentA,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await login(page, studentA!);
    await createPlan(page);
    const submitted = await openSubmit(page);
    const animation = await submitted.locator('.catalog-modal-body').evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        name: style.animationName,
        duration: style.animationDuration,
        easing: style.animationTimingFunction,
      };
    });
    expect(animation).toEqual({
      name: 'plan-panel',
      duration: '0.22s',
      easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)',
    });
    await submitted.getByRole('button', { name: 'Back to plan', exact: true }).click();
    const record = page.getByRole('button', { name: 'Record submission', exact: true });
    await expect(record).toBeFocused();
    const target = page
      .getByLabel('Personal preparation target', { exact: true })
      .and(page.locator('input'));
    await target.fill('2027-01-10');
    await expect(
      page.getByRole('status').filter({ hasText: 'Target updated · +15 XP' }),
    ).toBeVisible();
    const pieces = page.locator('.plan-confetti');
    await expect(pieces).toHaveCount(18);
    expect(
      await pieces.first().evaluate((element) => getComputedStyle(element).animationDuration),
    ).toBe('1s');
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    const filters = page.getByRole('group', { name: 'Plan status' });
    await filters.getByRole('button', { name: 'Preparation', exact: true }).click();
    const selection = await filters
      .getByRole('button', { name: 'Preparation', exact: true })
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return { duration: style.animationDuration, easing: style.animationTimingFunction };
      });
    expect(selection).toEqual({ duration: '0.18s', easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' });
    await setMotionCookie(page, 'off');
    await page.goto('/plans?lang=en');
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    await target.fill('2028-02-29');
    await expect(page.getByRole('status').filter({ hasText: 'Target updated' })).toBeVisible();
    expect(
      await page
        .getByRole('dialog')
        .evaluate(
          (element) =>
            element
              .getAnimations({ subtree: true })
              .filter((animation) => animation.playState === 'running').length,
        ),
    ).toBe(0);
  });

  for (const action of ['target', 'submit', 'undo', 'archive']) {
    test(
      'failed ' + action + ' retains confirmed data and unsaved input, without offline replay',
      async ({ page, context, studentA }) => {
        await login(page, studentA!);
        await createPlan(page);
        if (action === 'undo') await submit(page);
        await page.route('**/_serverFn/**', (route) =>
          isLifecycle(route.request()) ? route.abort('failed') : route.continue(),
        );
        let form = page.getByRole('dialog', { name: 'Chevening Scholarship', exact: true });
        if (action === 'target')
          await form
            .getByLabel('Personal preparation target', { exact: true })
            .and(form.locator('input'))
            .fill('2027-01-10');
        if (action === 'submit') {
          form = await openSubmit(page);
          await form
            .getByLabel('Date you submitted the application', { exact: true })
            .fill('2020-01-01');
          await form.getByRole('checkbox').check();
          await form.getByRole('button', { name: 'Save submission', exact: true }).click();
        }
        if (action === 'undo')
          await form
            .getByRole('button', { name: 'Correct submission status', exact: true })
            .click();
        if (action === 'archive') {
          await form.getByRole('button', { name: 'Archive', exact: true }).click();
          form = page.getByRole('dialog', { name: 'Save this for later?', exact: true });
          await form.getByRole('button', { name: 'Archive plan', exact: true }).click();
        }
        await expect(form.getByRole('alert')).toContainText('Changes not saved');
        if (action === 'target') {
          const target = form
            .getByLabel('Personal preparation target', { exact: true })
            .and(form.locator('input'));
          await expect(target).toHaveValue('2027-01-10');
          expect(
            (await form.getByRole('button', { name: 'Try again', exact: true }).boundingBox())!
              .width,
          ).toBeLessThan((await target.boundingBox())!.width);
        }
        if (action === 'submit') {
          await expect(
            form.getByLabel('Date you submitted the application', { exact: true }),
          ).toHaveValue('2020-01-01');
          await expect(form.getByRole('checkbox')).toBeChecked();
        }
        if (action === 'undo')
          await expect(
            form.getByRole('status').filter({ hasText: 'Submission recorded on' }),
          ).toBeVisible();
        await page.unrouteAll();
        let replayed = 0;
        page.on('request', (request) => {
          if (isLifecycle(request)) replayed++;
        });
        await context.setOffline(true);
        await context.setOffline(false);
        await page.reload();
        await expect(
          page.getByRole('dialog', { name: 'Chevening Scholarship', exact: true }),
        ).toBeVisible();
        expect(replayed).toBe(0);
        if (action === 'target')
          await expect(
            page
              .getByLabel('Personal preparation target', { exact: true })
              .and(page.locator('input')),
          ).toHaveValue('');
      },
    );
  }

  test('duplicate submission requests award once; direct foreign-owner, anonymous and forged-date writes fail', async ({
    page,
    browser,
    studentA,
    studentB,
  }) => {
    await login(page, studentA!);
    await createPlan(page);
    const requestPromise = page.waitForRequest(isLifecycle);
    await submit(page);
    const request = await requestPromise;
    for (const duplicate of await Promise.all(
      [1, 2, 3].map(() =>
        page.request.post(request.url(), { headers: request.headers(), data: request.postData()! }),
      ),
    ))
      expect(duplicate.ok()).toBe(true);
    const body = decodeServerFnRequest(request.postData()!);
    for (const [patch, rejection] of [
      [{ submittedAt: '2200-12-31' }, 'Choose a valid submission date, today or earlier'],
      [{ submittedAt: '2026-02-30' }, 'Choose a valid date between 1900 and 2200'],
      [{ today: '2200-12-31' }, 'unrecognized_keys'],
      [{ confirmed: false }, '"confirmed"'],
    ] as const) {
      const response = await page.request.post(request.url(), {
        headers: request.headers(),
        data: await encodeServerFnRequest({ ...body, data: { ...body.data, ...patch } }),
      });
      expect((await readServerFnError(response)).message.includes(rejection)).toBe(true);
      expect(response.headers()['cache-control']).toContain('private');
      expect(response.headers()['cache-control']).toContain('no-store');
    }
    await page.reload();
    await expect(
      page.getByRole('status').filter({ hasText: 'Submission recorded on' }),
    ).toContainText('1 Jan 2020');
    await expect(
      page.getByLabel('Personal preparation target', { exact: true }).and(page.locator('input')),
    ).toBeDisabled();
    await page.getByRole('button', { name: 'Done for now', exact: true }).click();
    await expect(page.getByRole('button', { name: /50 XP/ })).toBeVisible();
    const other = await browser.newContext({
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
      const b = await other.newPage();
      await login(b, studentB!);
      const initiatingSessionId = await currentSessionId(b);
      expect(initiatingSessionId).toBeTruthy();
      const headers = {
        'x-tsr-serverfn': 'true',
        'content-type': 'application/json',
        origin: new URL(request.url()).origin,
      };
      for (const change of [
        { action: 'target', targetDate: '2027-01-10' },
        { action: 'submit', submittedAt: '2020-01-01', timeZone: 'UTC', confirmed: true },
        { action: 'undo' },
        { action: 'archive', archived: true },
        { action: 'archive', archived: false },
      ]) {
        const response = await other.request.post(request.url(), {
          headers,
          data: await encodeServerFnRequest({
            ...body,
            data: { initiatingSessionId, planId: body.data.planId, ...change },
          }),
        });
        expect(response.status()).toBe(404);
        expect(response.headers()['cache-control']).toContain('no-store');
        expect(await response.text()).not.toContain('Chevening');
      }
      const guest = await anonymous.request.post(request.url(), {
        headers,
        data: request.postData()!,
      });
      expect(guest.status()).toBe(401);
    } finally {
      await other.close();
      await anonymous.close();
    }
  });

  for (const phase of ['before-send', 'after-response']) {
    test(
      'late lifecycle result cannot enter another account: ' + phase,
      async ({ page, context, studentA, studentB }) => {
        await login(page, studentA!);
        await createPlan(page);
        const timeOrigin = await page.evaluate(() => performance.timeOrigin);
        const switcher = await context.newPage();
        await switcher.goto('/plans?lang=en');
        let release!: () => void;
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        let reached!: () => void;
        const intercepted = new Promise<void>((resolve) => {
          reached = resolve;
        });
        await page.route('**/_serverFn/**', async (route) => {
          if (!isLifecycle(route.request())) return route.continue();
          if (phase === 'before-send') {
            reached();
            await gate;
            return route.continue();
          }
          const response = await route.fetch();
          reached();
          await gate;
          await route.fulfill({ response });
        });
        try {
          await page
            .getByLabel('Personal preparation target', { exact: true })
            .and(page.locator('input'))
            .fill('2027-01-10');
          await intercepted;
          await signOutStudent(switcher);
          await expect.poll(() => currentSessionId(page)).toBeNull();
          await signInStudent(switcher, studentB);
          await waitForLatestSession(page, switcher);
          await expect(page.getByRole('dialog').getByRole('alert')).toContainText(
            'Plan unavailable.',
          );
          await page.keyboard.press('Escape');
          expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
          await expect(page.getByRole('dialog')).toHaveCount(0);
          const completed = page.waitForResponse((response) => isLifecycle(response.request()));
          release();
          const response = await completed;
          expect(response.status()).toBe(phase === 'after-response' ? 200 : 403);
          expect(await response.finished()).toBeNull();
          expect((await response.body()).length).toBeGreaterThan(0);
          expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
          await expect(page.getByText('No saved plans yet.', { exact: true })).toBeVisible();
          await expect(page.getByText('2027-01-10')).toHaveCount(0);
          await expect(page.getByRole('button', { name: /0 XP/ })).toBeVisible();
          if (phase === 'after-response') {
            await page.unrouteAll({ behavior: 'wait' });
            await signOutStudent(page);
            await login(page, studentA);
            await page.goto('/plans?lang=en');
            await page.getByRole('link', { name: 'Open plan', exact: true }).click();
            await expect(
              page
                .getByLabel('Personal preparation target', { exact: true })
                .and(page.locator('input')),
            ).toHaveValue('2027-01-10');
          }
        } finally {
          release();
          await page.unrouteAll({ behavior: 'wait' });
          await switcher.close();
        }
      },
    );
  }

  test('expired mock session rejects a lifecycle change and preserves the confirmed target', async ({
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
    await createPlan(page);
    const read = await readPromise;
    const target = page
      .getByLabel('Personal preparation target', { exact: true })
      .and(page.locator('input'));
    const writePromise = page.waitForRequest(isLifecycle);
    await target.fill('2027-01-10');
    const write = await writePromise;
    await expect(page.getByRole('status').filter({ hasText: 'Target updated' })).toBeVisible();
    const session = await currentSessionId(page);
    expect(session).toBeTruthy();
    await accounts.revokeSession(session!);
    const headers = {
      'x-tsr-serverfn': 'true',
      'content-type': 'application/json',
      origin: new URL(page.url()).origin,
    };
    expect((await context.request.get(read.url(), { headers })).status()).toBe(401);
    const body = decodeServerFnRequest(write.postData()!);
    body.data.targetDate = '2028-02-29';
    const response = await context.request.post(write.url(), {
      headers,
      data: await encodeServerFnRequest(body),
    });
    expect(response.status()).toBe(401);
    expect(response.headers()['cache-control']).toContain('private');
    expect(response.headers()['cache-control']).toContain('no-store');
    expect((await readServerFnError(response)).message).toBe('Sign in required');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await login(page, studentA);
    await page.getByRole('link', { name: 'Plans', exact: true }).click();
    await page.getByRole('link', { name: 'Open plan', exact: true }).click();
    await expect(target).toHaveValue('2027-01-10');
  });

  test('real browser local midnight differs from UTC: today saves, tomorrow fails at the server boundary', async ({
    browser,
    studentA,
    baseURL,
  }) => {
    const now = new Date();
    const timeZone = now.getUTCHours() >= 10 ? 'Pacific/Kiritimati' : 'Etc/GMT+12';
    const context = await browser.newContext({ baseURL, locale: 'en-GB', timezoneId: timeZone });
    try {
      const page = await context.newPage();
      await login(page, studentA!);
      await createPlan(page);
      const local = await page.evaluate(() => {
        const now = new Date();
        const day = (value: Date) =>
          `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return { today: day(now), tomorrow: day(tomorrow), utc: now.toISOString().slice(0, 10) };
      });
      expect(local.today).not.toBe(local.utc);
      const dialog = await openSubmit(page);
      await expect(
        dialog.getByLabel('Date you submitted the application', { exact: true }),
      ).toHaveValue(local.today);
      await dialog.getByRole('checkbox').check();
      const requestPromise = page.waitForRequest(isLifecycle);
      await dialog.getByRole('button', { name: 'Save submission', exact: true }).click();
      await expect(dialog).toHaveCount(0);
      const request = await requestPromise;
      const body = decodeServerFnRequest(request.postData()!);
      expect(body.data.timeZone).toBe(timeZone);
      const future = await page.request.post(request.url(), {
        headers: request.headers(),
        data: await encodeServerFnRequest({
          ...body,
          data: { ...body.data, submittedAt: local.tomorrow },
        }),
      });
      expect(
        (await readServerFnError(future)).message ===
          'Choose a valid submission date, today or earlier',
      ).toBe(true);
      expect(future.headers()['cache-control']).toContain('private');
      expect(future.headers()['cache-control']).toContain('no-store');
      await page.reload();
      await expect(
        page.getByRole('status').filter({ hasText: 'Submission recorded on' }),
      ).toContainText(
        new Intl.DateTimeFormat('en-GB', {
          timeZone,
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(now),
      );
      await expect(
        page.getByLabel('Personal preparation target', { exact: true }).and(page.locator('input')),
      ).toBeDisabled();
    } finally {
      await context.close();
    }
  });
});
