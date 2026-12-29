import { migrateD1 } from './fixtures/migrate-d1';
import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, readdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { seedPreRetirementCatalog } from './fixtures/pre-retirement-catalog';
import { lookup } from './fixtures/static-plans';
import { createPrivate } from '../../src/db/private-opportunities.store.server';
import programs from '../../docs/research/catalog-archive/programs.json' with { type: 'json' };
import { selectPlans, changeCatalogTarget, recordCheck } from '../../src/db/plans.store.server';

test('retirement migration preserves populated pre-retirement rows, defaults and foreign keys; repeat is safe', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-retirement-migration-'));
  const baseline = join(path, 'baseline');
  await mkdir(baseline);
  for (const file of (await readdir('drizzle')).filter((file) => file.endsWith('.sql'))) {
    if (file < '0010') await cp('drizzle/' + file, join(baseline, file));
  }
  const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
  config.d1_databases[0].migrations_dir = baseline;
  const configPath = join(path, 'wrangler.json');
  await writeFile(configPath, JSON.stringify(config));
  const migrate = async (args: string[] = []) =>
    expect((await migrateD1(path, args)).exitCode).toBe(0);
  await migrate(['--config', configPath]);
  const proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  const db = proxy.env.DB;
  try {
    await seedPreRetirementCatalog(db);
    await db
      .prepare("INSERT INTO catalog_documents VALUES ('opportunityOrder', '[\"mext\"]')")
      .run();
    await db
      .prepare(
        "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at, notes, notes_version, target_date, submitted_at, state, archived) SELECT 'retained', 'owner', id, source, logo_path, '2026-07-01', 'Retained notes', 3, '2027-03-14', '2026-07-01', 'submitted', 1 FROM catalog_opportunities",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO tasks (id, student_id, plan_id, title, created_at) VALUES ('task', 'owner', 'retained', 'Linked task', '2026-07-01')",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO personal_events (id, student_id, plan_id, title, date, end_date, all_day, created_at) VALUES ('event', 'owner', 'retained', 'Linked event', '2026-07-01', '2026-07-01', 1, '2026-07-01')",
      )
      .run();
    await db.prepare("INSERT INTO awards VALUES ('owner', 'submit:mext', 50, '2026-07-01')").run();
    await db
      .prepare(
        "INSERT INTO study_profiles VALUES ('owner', 'Student', 'S2', 'Science', '[\"japan\"]', 2)",
      )
      .run();
    await db.prepare("INSERT INTO student_preferences VALUES ('owner', 'en', 1, 3)").run();
    await db
      .prepare(
        "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) SELECT 'gone', 'owner', 'retired', json_set(source,'$.id','retired'), logo_path, '2026-07-01' FROM catalog_opportunities",
      )
      .run();
    await createPrivate(db, 'other', {
      opportunityId: 'manual-own',
      notes: 'Secret',
      targetDate: '',
      details: {
        name: 'Private',
        type: 'university',
        country: 'uk',
        provider: '',
        levels: [],
        summary: '',
        url: '',
      },
    });
    for (const id of ['oxford-university', 'csc']) {
      const saved = programs.find((program) => program.id === id)!;
      await db
        .prepare(
          "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) VALUES (?, 'legacy', ?, ?, '', '2026-07-01')",
        )
        .bind(id, id, JSON.stringify(saved))
        .run();
    }
    await db
      .prepare(
        "INSERT INTO awards VALUES ('legacy', 'check:oxford-university:cv', 10, '2026-07-01')",
      )
      .run();
    const tables = [
      'plans',
      'tasks',
      'personal_events',
      'awards',
      'study_profiles',
      'student_preferences',
    ];
    const rows = () =>
      Promise.all(
        tables.map(
          async (table) =>
            (await db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()).results,
        ),
      );
    const before = await rows();
    await migrate();
    await migrate();
    expect(await rows()).toEqual(before);
    expect(
      (await db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'catalog_%'").all())
        .results,
    ).toEqual([]);
    expect(await selectPlans(db, 'other')).toMatchObject([{ isPrivate: true, notes: 'Secret' }]);
    expect(await selectPlans(db, 'other', 'retained', lookup)).toEqual([]);
    expect(await selectPlans(db, 'owner', 'gone', lookup)).toMatchObject([
      { unavailable: true, source: { name: 'MEXT Scholarship' } },
    ]);
    expect((await db.prepare('PRAGMA foreign_key_check').all()).results).toEqual([]);
    expect((await selectPlans(db, 'owner', 'retained', lookup))[0]).toMatchObject({
      unavailable: false,
      kind: 'scholarship',
      country: { id: 'japan', en: 'Japan' },
      notes: 'Retained notes',
      notesVersion: 3,
      targetDate: '2027-03-14',
      state: 'submitted',
      archived: true,
    });
    await expect(
      db
        .prepare(
          "INSERT INTO tasks (id, student_id, plan_id, title, created_at) VALUES ('foreign-task', 'other-owner', 'retained', 'Reject foreign link', '2026-07-01')",
        )
        .run(),
    ).rejects.toThrow();
    await expect(
      db
        .prepare(
          "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) SELECT 'duplicate', student_id, opportunity_id, last_source, logo_path, created_at FROM plans WHERE id='retained'",
        )
        .run(),
    ).rejects.toThrow();
    expect(await rows()).toEqual(before);
    expect(await selectPlans(db, 'legacy', 'csc', lookup)).toMatchObject([
      {
        opportunityId: 'csc',
        unavailable: true,
        source: { name: programs.find((p) => p.id === 'csc')!.name },
      },
    ]);
    const planId = 'oxford-university';
    expect(await selectPlans(db, 'legacy', planId, lookup)).toMatchObject([
      {
        opportunityId: planId,
        kind: 'university',
        unavailable: false,
        awardedChecks: { cv: true },
      },
    ]);
    const change = { planId, opportunityId: 'oxford-graduate' };
    expect(await changeCatalogTarget(db, 'other', change, lookup)).toBe(false);
    expect(await changeCatalogTarget(db, 'legacy', change, lookup)).toBe(true);
    expect(await recordCheck(db, 'legacy', planId, 'cv', true)).toEqual({ found: true, gained: 0 });
    expect(await selectPlans(db, 'legacy', planId, lookup)).toMatchObject([
      { opportunityId: 'oxford-graduate', awardedChecks: { cv: true } },
    ]);
  } finally {
    await proxy.dispose();
    await rm(path, { recursive: true, force: true });
  }
}, 60_000);
