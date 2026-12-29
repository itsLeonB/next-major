import { migrateD1 } from './fixtures/migrate-d1';
import { test, expect } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';

test('generated D1 migrations enforce one Plan across states, preserve owners, and apply again', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-plans-'));
  const migrate = async () => {
    const result = await migrateD1(path);
    expect(result.exitCode).toBe(0);
  };
  await migrate();
  const proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  const db = proxy.env.DB;
  const insert = (id: string, student: string) =>
    db
      .prepare(
        "INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) VALUES (?, ?, 'mext', '{}', '/assets/mext.png', '2026-12-10T00:00:00Z')",
      )
      .bind(id, student)
      .run();
  try {
    await insert('first', 'student-a');
    for (const state of ['saved', 'preparing', 'submitted']) {
      await db
        .prepare('UPDATE plans SET state = ?, archived = 1 WHERE id = ?')
        .bind(state, 'first')
        .run();
      await expect(insert('duplicate-' + state, 'student-a')).rejects.toThrow(
        /UNIQUE constraint failed/,
      );
    }
    await insert('second', 'student-b');
    await expect(
      db.prepare("UPDATE plans SET state = 'invalid' WHERE id = 'second'").run(),
    ).rejects.toThrow(/CHECK constraint failed/);
    await migrate();
    const rows = await db
      .prepare('SELECT id, student_id, state, archived FROM plans ORDER BY id')
      .all();
    expect(rows.results).toEqual([
      { id: 'first', student_id: 'student-a', state: 'submitted', archived: 1 },
      { id: 'second', student_id: 'student-b', state: 'saved', archived: 0 },
    ]);
  } finally {
    await proxy.dispose();
    await rm(path, { recursive: true, force: true });
  }
}, 30_000);
