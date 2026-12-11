import { test, expect } from 'bun:test';
import { mkdtemp, mkdir, readdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { seedPreRetirementCatalog } from './fixtures/pre-retirement-catalog';
import { selectPlans } from '../src/features/plans/plans.store.server';

test('retirement migration preserves populated pre-retirement rows, defaults and foreign keys; repeat is safe', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-retirement-migration-'));
  const baseline = join(path, 'baseline'); await mkdir(baseline);
  for (const file of (await readdir('drizzle')).filter(file => file.endsWith('.sql'))) {
    if (!(await readFile('drizzle/' + file, 'utf8')).includes('ADD `active`')) await cp('drizzle/' + file, join(baseline, file));
  }
  const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
  config.d1_databases[0].migrations_dir = baseline;
  const configPath = join(path, 'wrangler.json'); await writeFile(configPath, JSON.stringify(config));
  const migrate = (args: string[] = []) => expect(Bun.spawnSync(['bunx', 'wrangler', 'd1', 'migrations', 'apply', 'nextmajor-local', '--local', '--persist-to', path, '--force', ...args]).exitCode).toBe(0);
  migrate(['--config', configPath]);
  const proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  const db = proxy.env.DB;
  try {
    await seedPreRetirementCatalog(db);
    await db.prepare("INSERT INTO catalog_documents VALUES ('opportunityOrder', '[\"mext\"]')").run();
    await db.prepare("INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at, notes, notes_version, target_date, submitted_at, state, archived) SELECT 'retained', 'owner', id, source, logo_path, '2026-07-01', 'Retained notes', 3, '2027-03-14', '2026-07-01', 'submitted', 1 FROM catalog_opportunities").run();
    await db.prepare("INSERT INTO tasks (id, student_id, plan_id, title, created_at) VALUES ('task', 'owner', 'retained', 'Linked task', '2026-07-01')").run();
    await db.prepare("INSERT INTO personal_events (id, student_id, plan_id, title, date, end_date, all_day, created_at) VALUES ('event', 'owner', 'retained', 'Linked event', '2026-07-01', '2026-07-01', 1, '2026-07-01')").run();
    await db.prepare("INSERT INTO awards VALUES ('owner', 'submit:mext', 50, '2026-07-01')").run();
    await db.prepare("INSERT INTO study_profiles VALUES ('owner', 'Student', 'S2', 'Science', '[\"japan\"]', 2)").run();
    await db.prepare("INSERT INTO student_preferences VALUES ('owner', 'en', 1, 3)").run();
    const tables = ['plans', 'tasks', 'personal_events', 'awards', 'study_profiles', 'student_preferences', 'catalog_documents'];
    const rows = () => Promise.all(tables.map(async table => (await db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()).results));
    const before = await rows();
    const catalog = (await db.prepare('SELECT * FROM catalog_opportunities').all()).results;
    migrate(); migrate();
    expect(await rows()).toEqual(before);
    expect((await db.prepare('SELECT * FROM catalog_opportunities').all()).results).toEqual(catalog.map(row => ({ ...row, active: 1 })));
    expect((await db.prepare('PRAGMA foreign_key_check').all()).results).toEqual([]);
    expect((await selectPlans(db, 'owner'))[0]).toMatchObject({ unavailable: false, country: { id: 'Jepang', en: 'Japan' }, notes: 'Retained notes', notesVersion: 3, targetDate: '2027-03-14', state: 'submitted', archived: true });
    await expect(db.prepare("INSERT INTO tasks (id, student_id, plan_id, title, created_at) VALUES ('foreign-task', 'other-owner', 'retained', 'Reject foreign link', '2026-07-01')").run()).rejects.toThrow();
    await expect(db.prepare("INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) SELECT 'duplicate', student_id, opportunity_id, last_source, logo_path, created_at FROM plans WHERE id='retained'").run()).rejects.toThrow();
    expect(await rows()).toEqual(before);
  } finally { await proxy.dispose(); await rm(path, { recursive: true, force: true }); }
}, 60_000);
