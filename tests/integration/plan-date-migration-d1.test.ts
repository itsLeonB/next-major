import { migrateD1 } from './fixtures/migrate-d1';
import { disposeD1 } from './fixtures/dispose-d1';
import { test, expect } from 'bun:test';
import { mkdir, mkdtemp, cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { seedPreRetirementCatalog } from './fixtures/pre-retirement-catalog';
import { readProgress } from '../../src/db/plans.store.server';
import { selectPlans } from './fixtures/static-plans';
import { displayPlanDate } from '../../src/features/plans/lifecycle';

test('populated pre-date D1 Plans retain personal data and render unknown submission dates in ID/EN', async () => {
  await mkdir('/tmp/next-major-spec-1', { recursive: true });
  const path = await mkdtemp('/tmp/next-major-spec-1/issue-7-date-d1-');
  let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>> | undefined;
  try {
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
    const db = proxy.env.DB;
    await seedPreRetirementCatalog(db);
    const fixtures = [
      { owner: 'saved-owner', state: 'saved', archived: 0 },
      { owner: 'preparing-owner', state: 'preparing', archived: 0 },
      { owner: 'submitted-owner', state: 'submitted', archived: 0 },
      { owner: 'archived-owner', state: 'submitted', archived: 1 },
    ];
    for (const { owner, state, archived } of fixtures) {
      await db
        .prepare(
          'INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, state, archived, created_at, checks, notes, notes_version) SELECT ?, ?, id, source, logo_path, ?, ?, ?, ?, ?, ? FROM catalog_opportunities WHERE id = ?',
        )
        .bind(
          owner,
          owner,
          state,
          archived,
          '2026-07-01',
          JSON.stringify({
            eligibility: state !== 'saved',
            cv: false,
            academic: false,
            statement: false,
            reference: false,
          }),
          'Retained 日本語 ' + owner,
          3,
          'mext',
        )
        .run();
      await db
        .prepare('INSERT INTO awards (student_id, key, points, created_at) VALUES (?, ?, ?, ?)')
        .bind(owner, 'submit:mext', 50, '2026-07-01')
        .run();
    }
    const rows = async () => (await db.prepare('SELECT * FROM plans ORDER BY id').all()).results;
    const awards = async () =>
      (await db.prepare('SELECT * FROM awards ORDER BY student_id, key').all()).results;
    const before = await rows();
    const earned = await awards();
    expect(before).toHaveLength(4);
    expect((await migrate()).exitCode).toBe(0);
    const after = await rows();
    expect(
      after.map(
        ({
          target_date: _targetDate,
          submitted_at: _submittedAt,
          private_version: _version,
          ...row
        }) => row,
      ),
    ).toEqual(before);
    expect(
      after.every(
        (row) => row.target_date === '' && row.submitted_at === '' && row.private_version === 0,
      ),
    ).toBe(true);
    expect(await awards()).toEqual(earned);
    expect((await migrate()).exitCode).toBe(0);
    expect(await rows()).toEqual(after);
    for (const { owner, state, archived } of fixtures) {
      const [plan] = await selectPlans(db, owner);
      expect(await selectPlans(db, owner)).toHaveLength(1);
      expect(plan).toMatchObject({
        id: owner,
        state,
        archived: Boolean(archived),
        notes: 'Retained 日本語 ' + owner,
        notesVersion: 3,
        targetDate: '',
        submittedAt: '',
        checks: { eligibility: state !== 'saved', cv: false },
      });
      expect(await readProgress(db, owner)).toMatchObject({
        xp: 50,
        submissionRecorded: state === 'submitted' && !archived,
      });
      if (state === 'submitted') {
        // PlanCard and SubmissionBanner both use this production display boundary.
        expect(displayPlanDate(plan.submittedAt)).toBe('Not set');
      }
    }
    expect(await rows()).toEqual(after);
    expect(await awards()).toEqual(earned);
  } finally {
    await disposeD1(proxy, path);
  }
}, 60_000);
