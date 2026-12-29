import { migrateD1 } from './fixtures/migrate-d1';
import { disposeD1 } from './fixtures/dispose-d1';
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { mkdir, mkdtemp, cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import {
  changeCatalogTarget,
  recordCheck,
  writeNotes,
  readProgress,
} from '../../src/db/plans.store.server';
import { saveCatalogPlans, selectPlans, lookup } from './fixtures/static-plans';
import { seedPreRetirementCatalog } from './fixtures/pre-retirement-catalog';

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
let directory: string | undefined;
beforeAll(async () => {
  await mkdir('/tmp/next-major-spec-1', { recursive: true });
  const path = (directory = await mkdtemp('/tmp/next-major-spec-1/issue-5-d1-'));
  const baseline = join(path, 'baseline');
  await mkdir(baseline);
  for (const file of [
    '0000_catalog-opportunity.sql',
    '0001_loud_mongu.sql',
    '0002_awesome_slipstream.sql',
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
      "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) SELECT 'preparation-migration', 'migration-owner', id, source, logo_path, '2026-07-01' FROM catalog_opportunities WHERE id = 'mext'",
    )
    .run();
  expect((await migrate()).exitCode).toBe(0);
  expect((await selectPlans(db, 'migration-owner'))[0]).toMatchObject({
    id: 'preparation-migration',
    notes: '',
    notesVersion: 0,
    checks: { eligibility: false, cv: false, academic: false, statement: false, reference: false },
  });
  expect((await migrate()).exitCode).toBe(0);
}, 60_000);
afterAll(() => disposeD1(proxy, directory));

test('published Plans save without legacy rows and restore with a mixed comparison', async () => {
  const owner = 'published';
  const id = 'commonwealth-masters';
  expect(
    await db
      .prepare('SELECT name FROM sqlite_master WHERE name = ?')
      .bind('catalog_opportunities')
      .first(),
  ).toBeNull();
  const saved = await saveCatalogPlans(db, owner, [id]);
  expect(saved?.plans[0]).toMatchObject({
    opportunityId: id,
    unavailable: false,
    country: { en: 'United Kingdom' },
    source: { name: 'Commonwealth Master’s Scholarships' },
  });
  const plan = saved!.plans[0];
  await writeNotes(db, owner, plan.id, 'Keep notes', 0);
  await recordCheck(db, owner, plan.id, 'cv', true);
  await db
    .prepare("UPDATE plans SET archived=1, target_date='2028-01-01' WHERE id=?")
    .bind(plan.id)
    .run();
  expect(await selectPlans(db, 'another', plan.id)).toEqual([]);
  expect(await saveCatalogPlans(db, owner, [id, 'not-in-catalog'], true)).toBeNull();
  expect((await selectPlans(db, owner))[0].archived).toBe(true);
  const ids = [id, 'oxford-graduate', 'mext'];
  const compared = await saveCatalogPlans(db, owner, ids, true);
  expect(compared).toMatchObject({
    gained: 20,
    plans: [
      {
        id: plan.id,
        archived: false,
        notes: 'Keep notes',
        checks: { cv: true },
        targetDate: '2028-01-01',
      },
      {
        opportunityId: 'oxford-graduate',
        unavailable: false,
        source: { name: 'Oxford graduate admissions' },
      },
      { opportunityId: 'mext', unavailable: false },
    ],
  });
  expect(await saveCatalogPlans(db, owner, ids, true)).toEqual({
    plans: compared!.plans,
    gained: 0,
  });
  expect(await selectPlans(db, owner)).toHaveLength(3);
  expect((await saveCatalogPlans(db, owner, ['oxford-university']))?.plans[0]).toMatchObject({
    source: { name: 'University of Oxford' },
    unavailable: false,
  });
});

test('a Plan saved from an earlier published card opens with its original identity and award', async () => {
  const owner = 'published-card';
  const id = 'oxford-graduate';
  const [plan] = (await saveCatalogPlans(db, owner, [id]))!.plans;
  const { name, provider, summary, countryID, country, type, levels, url } = (await lookup(id))!;
  await db
    .prepare('UPDATE plans SET last_source=? WHERE id=?')
    .bind(
      JSON.stringify({ id, name, provider, summary, countryID, country, type, levels, url }),
      plan.id,
    )
    .run();
  await recordCheck(db, owner, plan.id, 'cv', true);
  expect((await selectPlans(db, owner))[0]).toMatchObject({
    id: plan.id,
    kind: 'admission',
    unavailable: false,
    awardedChecks: { cv: true },
  });
  const retired = {
    kind: 'admission',
    unavailable: true,
    source: { name },
    country: { en: country },
    awardedChecks: { cv: true },
  };
  expect((await selectPlans(db, owner, plan.id, async () => undefined))[0]).toMatchObject(retired);
  const university = (await lookup('oxford-university'))!;
  const replacement = async (key: string) => (key === id ? { ...university, id } : lookup(key));
  expect((await selectPlans(db, owner, plan.id, replacement))[0]).toMatchObject(retired);
  expect(
    await changeCatalogTarget(db, owner, { planId: plan.id, opportunityId: id }, replacement),
  ).toBe(false);
  await writeNotes(db, owner, plan.id, 'Private draft', 0);
  for (const archived of [false, true]) {
    if (archived) await db.prepare('UPDATE plans SET archived=1 WHERE id=?').bind(plan.id).run();
    const before = await selectPlans(db, owner, undefined, replacement);
    expect(await saveCatalogPlans(db, owner, [id], false, replacement)).toBeNull();
    expect(await saveCatalogPlans(db, owner, ['mext', id], true, replacement)).toBeNull();
    expect(await selectPlans(db, owner, undefined, replacement)).toEqual(before);
    expect(await readProgress(db, owner)).toMatchObject({ xp: 10, compared: false });
    expect(await saveCatalogPlans(db, owner, [id])).toMatchObject({
      plans: [
        {
          id: plan.id,
          archived: false,
          kind: 'admission',
          notes: 'Private draft',
          awardedChecks: { cv: true },
        },
      ],
    });
  }
});

test('a legacy card with the wrong ID cannot restore a Plan or earn comparison XP', async () => {
  const owner = 'legacy-id-mismatch';
  const [plan] = (await saveCatalogPlans(db, owner, ['clarendon']))!.plans;
  const { id, name, provider, summary, countryID, country, type, levels, url } =
    (await lookup('mext'))!;
  await db
    .prepare('UPDATE plans SET archived=1, last_source=? WHERE id=?')
    .bind(
      JSON.stringify({ id, name, provider, summary, countryID, country, type, levels, url }),
      plan.id,
    )
    .run();
  expect(await saveCatalogPlans(db, owner, ['clarendon', 'oxford-university'], true)).toBeNull();
  expect(await selectPlans(db, owner)).toMatchObject([
    { id: plan.id, archived: true, unavailable: true },
  ]);
  expect(await readProgress(db, owner)).toMatchObject({ xp: 0, compared: false });
});

test('a retired published Plan retains the saved details without a legacy row', async () => {
  const owner = 'published-retired';
  const [plan] = (await saveCatalogPlans(db, owner, ['oxford-graduate']))!.plans;
  const retired = 'previous-admission';
  await db
    .prepare(
      "UPDATE plans SET opportunity_id=?, last_source=json_set(last_source, '$.id', ?) WHERE id=?",
    )
    .bind(retired, retired, plan.id)
    .run();
  expect(await selectPlans(db, owner, plan.id)).toEqual([
    { ...plan, opportunityId: retired, unavailable: true },
  ]);
  expect(await saveCatalogPlans(db, 'another', [retired])).toBeNull();
});

test('compared choices reopen unique owner Plans and award comparison once under retries', async () => {
  const first = await saveCatalogPlans(db, 'student-a', ['mext', 'tokyo-university'], true);
  expect(first?.plans).toHaveLength(2);
  expect(first?.gained).toBe(20);
  const duplicates = await Promise.all(
    [1, 2, 3].map(() => saveCatalogPlans(db, 'student-a', ['mext', 'tokyo-university'], true)),
  );
  for (const result of duplicates) {
    expect(result?.plans.map((plan) => plan.id)).toEqual(first?.plans.map((plan) => plan.id));
    expect(result?.gained).toBe(0);
  }
  expect(await readProgress(db, 'student-a')).toMatchObject({ xp: 20, level: 0, compared: true });
  expect(await selectPlans(db, 'student-a')).toHaveLength(2);
  expect(await selectPlans(db, 'student-b')).toHaveLength(0);
  await saveCatalogPlans(db, 'student-b', ['mext', 'tokyo-university'], true);
  expect(await readProgress(db, 'student-b')).toMatchObject({ xp: 20, compared: true });
});

test('checks commit state and one-time XP together, including concurrent checks and toggles', async () => {
  const [plan] = (await saveCatalogPlans(db, 'checks', ['mext']))!.plans;
  expect(plan.progress).toMatchObject({ completed: 0, state: 'saved' });
  const awarded = await Promise.all(
    [1, 2, 3].map(() => recordCheck(db, 'checks', plan.id, 'eligibility', true)),
  );
  expect(awarded.reduce((sum, result) => sum + result.gained, 0)).toBe(25);
  await Promise.all(
    ['cv', 'academic', 'statement', 'reference'].map((key) =>
      recordCheck(
        db,
        'checks',
        plan.id,
        key as 'cv' | 'academic' | 'statement' | 'reference',
        true,
      ),
    ),
  );
  expect((await selectPlans(db, 'checks', plan.id))[0]).toMatchObject({
    state: 'preparing',
    progress: { completed: 5, ready: true },
  });
  expect(await readProgress(db, 'checks')).toMatchObject({ xp: 65, level: 1, percent: 70 });
  for (const key of ['eligibility', 'cv', 'academic', 'statement', 'reference'] as const)
    await recordCheck(db, 'checks', plan.id, key, false);
  expect((await selectPlans(db, 'checks', plan.id))[0]).toMatchObject({
    state: 'saved',
    progress: { completed: 0 },
    awardedChecks: { eligibility: true },
  });
  expect(await recordCheck(db, 'checks', plan.id, 'eligibility', true)).toEqual({
    found: true,
    gained: 0,
  });
  expect(await readProgress(db, 'checks')).toMatchObject({ xp: 65 });
  await db
    .prepare("UPDATE plans SET state = 'submitted', archived = 1 WHERE id = ?")
    .bind(plan.id)
    .run();
  await recordCheck(db, 'checks', plan.id, 'eligibility', false);
  const [reopened] = (await saveCatalogPlans(db, 'checks', ['mext']))!.plans;
  expect(reopened).toMatchObject({ id: plan.id, state: 'submitted', archived: false });
});

test('reversed note writes report a conflict and never erase a confirmed newer note', async () => {
  const [plan] = (await saveCatalogPlans(db, 'notes', ['mext']))!.plans;
  expect(await writeNotes(db, 'notes', plan.id, 'Newer 日本語 <b>literal</b>', 0)).toEqual({
    status: 'saved',
    notes: 'Newer 日本語 <b>literal</b>',
    version: 1,
  });
  expect(await writeNotes(db, 'notes', plan.id, 'Older delayed edit', 0)).toEqual({
    status: 'conflict',
    notes: 'Newer 日本語 <b>literal</b>',
    version: 1,
  });
  const race = await Promise.all([
    writeNotes(db, 'notes', plan.id, 'Tab one', 1),
    writeNotes(db, 'notes', plan.id, 'Tab two', 1),
  ]);
  expect(race.filter((result) => result?.status === 'saved')).toHaveLength(1);
  expect(race.filter((result) => result?.status === 'conflict')).toHaveLength(1);
  const [stored] = await selectPlans(db, 'notes', plan.id);
  expect(stored.notesVersion).toBe(2);
  expect(stored.notes).toBe(race.find((result) => result?.status === 'saved')?.notes!);
  expect(await writeNotes(db, 'stranger', plan.id, 'Foreign write', 2)).toBeNull();
  expect(await recordCheck(db, 'stranger', plan.id, 'eligibility', true)).toEqual({
    found: false,
    gained: 0,
  });
  expect(await selectPlans(db, 'stranger', plan.id)).toHaveLength(0);
  expect(await readProgress(db, 'stranger')).toMatchObject({ xp: 0 });
});

test('award failures roll back comparison Plans and preparation state; failed notes preserve data', async () => {
  const [plan] = (await saveCatalogPlans(db, 'failure', ['mext']))!.plans;
  await db
    .prepare(
      "CREATE TRIGGER fail_award BEFORE INSERT ON awards WHEN NEW.student_id = 'failure' BEGIN SELECT RAISE(ABORT, 'controlled award failure'); END",
    )
    .run();
  try {
    await expect(recordCheck(db, 'failure', plan.id, 'eligibility', true)).rejects.toThrow(
      /controlled award failure/,
    );
    expect((await selectPlans(db, 'failure', plan.id))[0]).toMatchObject({
      state: 'saved',
      checks: { eligibility: false },
    });
    await expect(
      saveCatalogPlans(db, 'failure', ['mext', 'tokyo-university'], true),
    ).rejects.toThrow(/controlled award failure/);
    expect(await selectPlans(db, 'failure')).toHaveLength(1);
    expect(await readProgress(db, 'failure')).toMatchObject({ xp: 0, compared: false });
  } finally {
    await db.prepare('DROP TRIGGER fail_award').run();
  }
  await db
    .prepare(
      "CREATE TRIGGER fail_plan BEFORE INSERT ON plans WHEN NEW.student_id = 'failure' AND NEW.opportunity_id = 'tokyo-university' BEGIN SELECT RAISE(ABORT, 'controlled plan failure'); END",
    )
    .run();
  try {
    // The comparison award executes before this failure, so this checks rollback, not prevalidation.
    await expect(
      saveCatalogPlans(db, 'failure', ['mext', 'tokyo-university'], true),
    ).rejects.toThrow(/controlled plan failure/);
    expect(await readProgress(db, 'failure')).toMatchObject({ xp: 0, compared: false });
    expect(await selectPlans(db, 'failure')).toHaveLength(1);
  } finally {
    await db.prepare('DROP TRIGGER fail_plan').run();
  }
  await writeNotes(db, 'failure', plan.id, 'Keep this note', 0);
  await db
    .prepare(
      "CREATE TRIGGER fail_note BEFORE UPDATE OF notes ON plans WHEN NEW.student_id = 'failure' BEGIN SELECT RAISE(ABORT, 'controlled note failure'); END",
    )
    .run();
  try {
    await expect(writeNotes(db, 'failure', plan.id, 'Must not persist', 1)).rejects.toThrow();
    expect((await selectPlans(db, 'failure', plan.id))[0]).toMatchObject({
      notes: 'Keep this note',
      notesVersion: 1,
    });
  } finally {
    await db.prepare('DROP TRIGGER fail_note').run();
  }
});

test('invalid comparison cannot partly write; Catalog update and retirement retain personal preparation', async () => {
  expect(await saveCatalogPlans(db, 'catalog', ['mext', 'not-in-catalog'], true)).toBeNull();
  expect(await selectPlans(db, 'catalog')).toHaveLength(0);
  expect(await readProgress(db, 'catalog')).toMatchObject({ xp: 0 });
  const [plan] = (await saveCatalogPlans(db, 'catalog', ['mext']))!.plans;
  await writeNotes(db, 'catalog', plan.id, 'Retain my work', 0);
  await recordCheck(db, 'catalog', plan.id, 'eligibility', true);
  const updated = async () => ({ ...(await lookup('mext'))!, name: 'Updated MEXT' });
  expect((await selectPlans(db, 'catalog', plan.id, updated))[0]).toMatchObject({
    source: { name: 'Updated MEXT' },
    notes: 'Retain my work',
    progress: { completed: 1 },
  });
  expect((await selectPlans(db, 'catalog', plan.id, async () => undefined))[0]).toMatchObject({
    id: plan.id,
    unavailable: true,
    source: { name: 'Japanese Government (MEXT) Scholarship' },
    notes: 'Retain my work',
    progress: { completed: 1 },
  });
  expect(await readProgress(db, 'catalog')).toMatchObject({ xp: 25 });
});
