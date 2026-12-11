import { test, expect, beforeAll, afterAll } from 'bun:test';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { readGoals, writeProfile, writePreferences } from '../src/features/goals/goals.store.server';
import { readProgress } from '../src/features/plans/plans.store.server';

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
beforeAll(async () => {
  await mkdir('/tmp/next-major-spec-1', { recursive: true });
  const path = await mkdtemp('/tmp/next-major-spec-1/issue-6-d1-');
  const migrated = Bun.spawnSync(['bunx','wrangler','d1','migrations','apply','nextmajor-local','--local','--persist-to',path,'--force']);
  expect(migrated.exitCode).toBe(0);
  proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  db = proxy.env.DB;
}, 60_000);
afterAll(async () => { await proxy?.dispose(); });
const profile = { name: 'Maya 日本語', degree: 'S2' as const, field: 'Teknologi & data', countries: ['japan' as const], version: 0 };
test('owner goals and display preferences persist independently and award completion atomically once', async () => {
  expect(await readGoals(db, 'a')).toMatchObject({ profile: { name: '', version: 0 }, preferences: { language: 'en', reducedMotion: false } });
  expect(await writeProfile(db, 'a', { ...profile, degree: '', field: '' })).toMatchObject({ status: 'saved', gained: 0, profile: { version: 1 } });
  expect(await writeProfile(db, 'a', { ...profile, version: 1 })).toMatchObject({ status: 'saved', gained: 30, profile: { version: 2 } });
  const repeated = await Promise.all([1,2,3].map(() => writeProfile(db, 'a', { ...profile, name: 'Updated', version: 2 })));
  expect(repeated.filter(result => result.status === 'saved')).toHaveLength(1);
  expect(repeated.reduce((sum, result) => sum + result.gained, 0)).toBe(0);
  expect(await writePreferences(db, 'a', { language: 'id', reducedMotion: true, version: 0 })).toMatchObject({ status: 'saved', preferences: { version: 1 } });
  expect(await readGoals(db, 'a')).toMatchObject({ profile: { name: 'Updated', degree: 'S2', countries: ['japan'], version: 3 }, preferences: { language: 'id', reducedMotion: true, version: 1 } });
  expect(await readGoals(db, 'b')).toMatchObject({ profile: { name: '', version: 0 }, preferences: { language: 'en', version: 0 } });
  expect(await readProgress(db, 'a')).toMatchObject({ xp: 30, level: 1 });
  expect(await readProgress(db, 'b')).toMatchObject({ xp: 0 });
  expect(await writeProfile(db, 'a', { ...profile, name: 'Stale', version: 1 })).toMatchObject({ status: 'conflict', gained: 0, profile: { name: 'Updated', version: 3 } });
  expect(await writePreferences(db, 'a', { language: 'en', reducedMotion: false, version: 0 })).toMatchObject({ status: 'conflict', preferences: { language: 'id' } });
  expect(await writeProfile(db, 'a', { ...profile, degree: '', field: '', version: 3 })).toMatchObject({ status: 'saved', gained: 0 });
  expect(await writeProfile(db, 'a', { ...profile, version: 4 })).toMatchObject({ status: 'saved', gained: 0 });
  expect(await readProgress(db, 'a')).toMatchObject({ xp: 30 });
  expect(await writeProfile(db, 'uncreated', { ...profile, version: 9 })).toMatchObject({ status: 'conflict', profile: { version: 0 } });
  expect(await writePreferences(db, 'uncreated', { language: 'id', reducedMotion: true, version: 9 })).toMatchObject({ status: 'conflict', preferences: { version: 0 } });
});

test('failed awards roll back new or edited goals and failed preferences keep the prior data', async () => {
  await writeProfile(db, 'failure', { ...profile, degree: '', field: '' });
  await db.prepare("CREATE TRIGGER fail_profile_award BEFORE INSERT ON awards WHEN NEW.student_id IN ('failure', 'new-failure') BEGIN SELECT RAISE(ABORT, 'controlled profile award failure'); END").run();
  try {
    await expect(writeProfile(db, 'failure', { ...profile, version: 1 })).rejects.toThrow(/controlled profile award failure/);
    await expect(writeProfile(db, 'new-failure', profile)).rejects.toThrow(/controlled profile award failure/);
    expect(await readGoals(db, 'failure')).toMatchObject({ profile: { name: profile.name, degree: '', field: '', version: 1 } });
    expect(await readGoals(db, 'new-failure')).toMatchObject({ profile: { name: '', version: 0 } });
    expect(await readProgress(db, 'failure')).toMatchObject({ xp: 0 });
  } finally { await db.prepare('DROP TRIGGER fail_profile_award').run(); }
  await writePreferences(db, 'failure', { language: 'id', reducedMotion: true, version: 0 });
  await db.prepare("CREATE TRIGGER fail_preferences BEFORE UPDATE ON student_preferences WHEN NEW.student_id = 'failure' BEGIN SELECT RAISE(ABORT, 'controlled preferences failure'); END").run();
  try {
    await expect(writePreferences(db, 'failure', { language: 'en', reducedMotion: false, version: 1 })).rejects.toThrow();
    expect(await readGoals(db, 'failure')).toMatchObject({ preferences: { language: 'id', reducedMotion: true, version: 1 }, profile: { version: 1 } });
  } finally { await db.prepare('DROP TRIGGER fail_preferences').run(); }
});
