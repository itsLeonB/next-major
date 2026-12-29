import { migrateD1 } from './fixtures/migrate-d1';
import { disposeD1 } from './fixtures/dispose-d1';
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { mkdir, mkdtemp, cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { recordCheck, writeNotes, readProgress } from '../../src/db/plans.store.server';
import { saveCatalogPlans, selectPlans } from './fixtures/static-plans';
import { changePlanLifecycle } from '../../src/db/lifecycle.store.server';
import { localDay } from '../../src/features/plans/lifecycle';
import { seedPreRetirementCatalog } from './fixtures/pre-retirement-catalog';

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
let directory: string | undefined;
beforeAll(async () => {
  await mkdir('/tmp/next-major-spec-1', { recursive: true });
  const path = (directory = await mkdtemp('/tmp/next-major-spec-1/issue-7-d1-'));
  const baseline = join(path, 'baseline');
  await mkdir(baseline);
  for (const file of [
    '0000_catalog-opportunity.sql',
    '0001_loud_mongu.sql',
    '0002_awesome_slipstream.sql',
    '0003_tiny_butterfly.sql',
  ])
    await cp('drizzle/' + file, join(baseline, file));
  const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
  config.d1_databases[0].migrations_dir = baseline;
  const configPath = join(path, 'wrangler.json');
  await writeFile(configPath, JSON.stringify(config));
  const migrate = (extra: string[] = []) => migrateD1(path, extra);
  expect((await migrate(['--config', configPath])).exitCode).toBe(0);
  proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  db = proxy.env.DB;
  await seedPreRetirementCatalog(db);
  await db
    .prepare(
      "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) SELECT 'lifecycle-migration', 'migration', id, source, logo_path, '2026-07-01' FROM catalog_opportunities WHERE id = 'mext'",
    )
    .run();
  expect((await migrate()).exitCode).toBe(0);
  expect((await selectPlans(db, 'migration'))[0]).toMatchObject({
    targetDate: '',
    submittedAt: '',
    state: 'saved',
    archived: false,
  });
  expect((await migrate()).exitCode).toBe(0);
}, 60_000);
afterAll(() => disposeD1(proxy, directory));

test('a target commits with one legacy target award, including concurrent duplicates, clearing and repeating', async () => {
  const [plan] = (await saveCatalogPlans(db, 'target', ['mext']))!.plans;
  const results = await Promise.all(
    [1, 2, 3].map(() =>
      changePlanLifecycle(db, 'target', plan.id, { action: 'target', targetDate: '2027-01-10' }),
    ),
  );
  expect(results.reduce((sum, result) => sum + result.gained, 0)).toBe(15);
  expect((await selectPlans(db, 'target', plan.id))[0]).toMatchObject({
    id: plan.id,
    targetDate: '2027-01-10',
    state: 'saved',
  });
  await changePlanLifecycle(db, 'target', plan.id, { action: 'target', targetDate: '' });
  expect(
    await changePlanLifecycle(db, 'target', plan.id, {
      action: 'target',
      targetDate: '2028-02-29',
    }),
  ).toMatchObject({ found: true, gained: 0 });
  expect(await readProgress(db, 'target')).toMatchObject({ xp: 15 });
});

test('external submission requires no generic checklist; undo derives saved/preparing and never repeats XP', async () => {
  const [plan] = (await saveCatalogPlans(db, 'submit', ['mext']))!.plans;
  const submit = {
    action: 'submit' as const,
    submittedAt: localDay('Asia/Jakarta'),
    timeZone: 'Asia/Jakarta',
    confirmed: true as const,
  };
  const results = await Promise.all(
    [1, 2, 3].map(() => changePlanLifecycle(db, 'submit', plan.id, submit)),
  );
  expect(results.reduce((sum, result) => sum + result.gained, 0)).toBe(50);
  expect((await selectPlans(db, 'submit', plan.id))[0]).toMatchObject({
    state: 'submitted',
    submittedAt: submit.submittedAt,
    progress: { completed: 0, ready: false },
  });
  expect(await readProgress(db, 'submit')).toMatchObject({
    xp: 50,
    submissionRecorded: true,
    requirementsReviewed: false,
    preparationReady: false,
  });
  await changePlanLifecycle(db, 'submit', plan.id, { action: 'undo' });
  expect((await selectPlans(db, 'submit', plan.id))[0]).toMatchObject({
    state: 'saved',
    submittedAt: '',
  });
  expect(await readProgress(db, 'submit')).toMatchObject({ xp: 50, submissionRecorded: false });
  await recordCheck(db, 'submit', plan.id, 'cv', true);
  expect(
    await changePlanLifecycle(db, 'submit', plan.id, { ...submit, submittedAt: '2020-01-01' }),
  ).toMatchObject({ gained: 0 });
  await recordCheck(db, 'submit', plan.id, 'cv', false);
  expect((await selectPlans(db, 'submit', plan.id))[0].state).toBe('submitted');
  await recordCheck(db, 'submit', plan.id, 'eligibility', true);
  await changePlanLifecycle(db, 'submit', plan.id, { action: 'undo' });
  expect((await selectPlans(db, 'submit', plan.id))[0]).toMatchObject({
    state: 'preparing',
    submittedAt: '',
    checks: { eligibility: true, cv: false },
  });
  expect(await readProgress(db, 'submit')).toMatchObject({ xp: 85 });
});

test('archive/restore preserves stable identity, notes, checks, dates and awards through Catalog retirement', async () => {
  const [plan] = (await saveCatalogPlans(db, 'archive', ['mext']))!.plans;
  await writeNotes(db, 'archive', plan.id, 'Keep my 日本語 notes.', 0);
  await recordCheck(db, 'archive', plan.id, 'eligibility', true);
  await changePlanLifecycle(db, 'archive', plan.id, { action: 'target', targetDate: '2027-01-10' });
  await changePlanLifecycle(db, 'archive', plan.id, {
    action: 'submit',
    submittedAt: '2020-01-01',
    timeZone: 'America/Los_Angeles',
    confirmed: true,
  });
  const [before] = await selectPlans(db, 'archive', plan.id);
  await changePlanLifecycle(db, 'archive', plan.id, { action: 'archive', archived: true });
  expect((await selectPlans(db, 'archive', plan.id))[0]).toEqual({ ...before, archived: true });
  expect(await readProgress(db, 'archive')).toMatchObject({
    xp: 90,
    requirementsReviewed: false,
    submissionRecorded: false,
  });
  expect(
    await changePlanLifecycle(db, 'archive', plan.id, { action: 'archive', archived: false }),
  ).toEqual({ found: true, gained: 0 });
  expect((await selectPlans(db, 'archive', plan.id, async () => undefined))[0]).toMatchObject({
    unavailable: true,
    id: before.id,
    archived: false,
    state: 'submitted',
    notes: before.notes,
    notesVersion: before.notesVersion,
    checks: before.checks,
    progress: before.progress,
    targetDate: before.targetDate,
    submittedAt: before.submittedAt,
    awardedChecks: before.awardedChecks,
  });
  expect((await saveCatalogPlans(db, 'archive', ['mext']))?.plans[0].id).toBe(plan.id);
  expect(await selectPlans(db, 'archive')).toHaveLength(1);
  expect(await readProgress(db, 'archive')).toMatchObject({ xp: 90, submissionRecorded: true });
});

test('normal and comparison saves restore archived owned choices atomically without losing contents or farming awards', async () => {
  const owner = 'resave';
  const plan = (await saveCatalogPlans(db, owner, ['mext']))!.plans[0];
  await writeNotes(db, owner, plan.id, 'Keep notes and version', 0);
  await recordCheck(db, owner, plan.id, 'eligibility', true);
  await changePlanLifecycle(db, owner, plan.id, { action: 'target', targetDate: '2028-02-29' });
  await changePlanLifecycle(db, owner, plan.id, {
    action: 'submit',
    submittedAt: '2020-01-01',
    timeZone: 'UTC',
    confirmed: true,
  });
  const before = (await selectPlans(db, owner))[0];
  await changePlanLifecycle(db, owner, plan.id, { action: 'archive', archived: true });
  expect((await saveCatalogPlans(db, owner, ['mext']))!.plans).toEqual([before]);
  expect(await readProgress(db, owner)).toMatchObject({ xp: 90 });
  await changePlanLifecycle(db, owner, plan.id, { action: 'archive', archived: true });
  await db
    .prepare(
      "CREATE TRIGGER fail_restore_award BEFORE INSERT ON awards WHEN NEW.student_id='resave' BEGIN SELECT RAISE(ABORT,'restore rollback'); END",
    )
    .run();
  try {
    await expect(saveCatalogPlans(db, owner, ['mext', 'chevening'], true)).rejects.toThrow();
    expect(await selectPlans(db, owner)).toEqual([{ ...before, archived: true }]);
    expect(await readProgress(db, owner)).toMatchObject({ xp: 90, compared: false });
  } finally {
    await db.prepare('DROP TRIGGER fail_restore_award').run();
  }
  expect(
    await saveCatalogPlans(db, owner, ['mext', 'chevening'], true, async () => undefined),
  ).toBeNull();
  expect(await selectPlans(db, owner)).toEqual([{ ...before, archived: true }]);
  expect(await saveCatalogPlans(db, owner, ['mext', 'chevening'], true)).toMatchObject({
    gained: 20,
    plans: [before, { opportunityId: 'chevening', archived: false }],
  });
  await changePlanLifecycle(db, owner, plan.id, { action: 'archive', archived: true });
  expect(await saveCatalogPlans(db, owner, ['mext', 'chevening'], true)).toMatchObject({
    gained: 0,
    plans: [{ id: plan.id, archived: false }, { opportunityId: 'chevening' }],
  });
  expect(await selectPlans(db, owner)).toHaveLength(2);
  expect(await readProgress(db, owner)).toMatchObject({ xp: 110 });
  expect(
    await saveCatalogPlans(db, 'resave-stranger', ['mext'], false, async () => undefined),
  ).toBeNull();
});

test('the persistence boundary rejects invalid dates, future submissions and every foreign-owner lifecycle write', async () => {
  const [plan] = (await saveCatalogPlans(db, 'owner', ['mext']))!.plans;
  const [before] = await selectPlans(db, 'owner', plan.id);
  await expect(
    changePlanLifecycle(db, 'owner', plan.id, { action: 'target', targetDate: '2026-02-30' }),
  ).rejects.toThrow();
  await expect(
    changePlanLifecycle(db, 'owner', plan.id, {
      action: 'submit',
      submittedAt: '2200-12-31',
      timeZone: 'UTC',
      confirmed: true,
    }),
  ).rejects.toThrow();
  await expect(
    changePlanLifecycle(db, 'owner', plan.id, {
      action: 'submit',
      submittedAt: '2020-01-01',
      timeZone: 'Invalid/Zone',
      confirmed: true,
    }),
  ).rejects.toThrow();
  for (const change of [
    { action: 'target', targetDate: '2027-01-10' },
    { action: 'submit', submittedAt: '2020-01-01', timeZone: 'Asia/Jakarta', confirmed: true },
    { action: 'undo' },
    { action: 'archive', archived: true },
    { action: 'archive', archived: false },
  ] as const)
    expect(await changePlanLifecycle(db, 'stranger', plan.id, change)).toEqual({
      found: false,
      gained: 0,
    });
  expect((await selectPlans(db, 'owner', plan.id))[0]).toEqual(before);
  expect(await readProgress(db, 'owner')).toMatchObject({ xp: 0 });
  expect(await readProgress(db, 'stranger')).toMatchObject({ xp: 0 });
});

test('target/submission award failures roll back state, and failed archive/undo retains the confirmed Plan', async () => {
  const [plan] = (await saveCatalogPlans(db, 'rollback', ['mext']))!.plans;
  await db
    .prepare(
      "CREATE TRIGGER fail_lifecycle_award BEFORE INSERT ON awards WHEN NEW.student_id = 'rollback' BEGIN SELECT RAISE(ABORT, 'controlled lifecycle award failure'); END",
    )
    .run();
  try {
    await expect(
      changePlanLifecycle(db, 'rollback', plan.id, { action: 'target', targetDate: '2027-01-10' }),
    ).rejects.toThrow(/controlled lifecycle award failure/);
    await expect(
      changePlanLifecycle(db, 'rollback', plan.id, {
        action: 'submit',
        submittedAt: '2020-01-01',
        timeZone: 'UTC',
        confirmed: true,
      }),
    ).rejects.toThrow(/controlled lifecycle award failure/);
    expect((await selectPlans(db, 'rollback', plan.id))[0]).toMatchObject({
      targetDate: '',
      submittedAt: '',
      state: 'saved',
    });
    expect(await readProgress(db, 'rollback')).toMatchObject({ xp: 0 });
  } finally {
    await db.prepare('DROP TRIGGER fail_lifecycle_award').run();
  }
  await changePlanLifecycle(db, 'rollback', plan.id, {
    action: 'submit',
    submittedAt: '2020-01-01',
    timeZone: 'UTC',
    confirmed: true,
  });
  const [before] = await selectPlans(db, 'rollback', plan.id);
  await db
    .prepare(
      "CREATE TRIGGER fail_lifecycle_plan BEFORE UPDATE ON plans WHEN NEW.student_id = 'rollback' BEGIN SELECT RAISE(ABORT, 'controlled lifecycle plan failure'); END",
    )
    .run();
  try {
    for (const change of [
      { action: 'archive', archived: true },
      { action: 'undo' },
      { action: 'target', targetDate: '2027-01-10' },
    ] as const)
      await expect(changePlanLifecycle(db, 'rollback', plan.id, change)).rejects.toThrow();
    expect((await selectPlans(db, 'rollback', plan.id))[0]).toEqual(before);
    expect(await readProgress(db, 'rollback')).toMatchObject({ xp: 50 });
  } finally {
    await db.prepare('DROP TRIGGER fail_lifecycle_plan').run();
  }
});
