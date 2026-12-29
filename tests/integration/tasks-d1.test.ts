import { migrateD1 } from './fixtures/migrate-d1';
import { disposeD1 } from './fixtures/dispose-d1';
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { mkdir, mkdtemp, cp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import {
  createTaskRecord,
  selectTasks,
  editTaskRecord,
  completeTaskRecord,
  deleteTaskRecord,
} from '../../src/db/tasks.store.server';
import { readProgress } from '../../src/db/plans.store.server';
import { saveCatalogPlans, selectPlans } from './fixtures/static-plans';
import { seedPreRetirementCatalog } from './fixtures/pre-retirement-catalog';

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
let directory: string | undefined;
beforeAll(async () => {
  await mkdir('/tmp/next-major-spec-1', { recursive: true });
  const path = (directory = await mkdtemp('/tmp/next-major-spec-1/issue-9-d1-'));
  const baseline = join(path, 'baseline');
  await mkdir(baseline);
  for (const file of [
    '0000_catalog-opportunity.sql',
    '0001_loud_mongu.sql',
    '0002_awesome_slipstream.sql',
    '0003_tiny_butterfly.sql',
    '0004_ancient_millenium_guard.sql',
    '0005_nebulous_midnight.sql',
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
      'INSERT INTO plans (id, student_id, opportunity_id, last_source, logo_path, created_at) SELECT ?, ?, id, source, logo_path, ? FROM catalog_opportunities WHERE id=?',
    )
    .bind(crypto.randomUUID(), 'migration-owner', '2026-07-01', 'mext')
    .run();
  expect((await migrate()).exitCode).toBe(0);
  expect(await selectPlans(db, 'migration-owner')).toHaveLength(1);
  expect((await migrate()).exitCode).toBe(0);
  expect(await selectTasks(db, 'migration-owner')).toEqual([]);
}, 60_000);
afterAll(() => disposeD1(proxy, directory));
const fields = {
  title: 'Book IELTS',
  notes: '日本語 <b>plain text</b>\nSecond line',
  dueDate: '2028-02-29',
  planId: null,
  completed: false,
};

test('task create and duplicate requests reload exactly one record, never XP or checklist changes', async () => {
  const [plan] = (await saveCatalogPlans(db, 'crud', ['mext']))!.plans;
  const id = crypto.randomUUID();
  const input = { ...fields, planId: plan.id };
  const results = await Promise.all([1, 2, 3].map(() => createTaskRecord(db, 'crud', id, input)));
  for (const result of results)
    expect(result).toMatchObject({ status: 'saved', task: { id, ...input, version: 0 } });
  expect(await selectTasks(db, 'crud')).toMatchObject([{ id, ...input, planArchived: false }]);
  expect(await selectTasks(db, 'other')).toEqual([]);
  expect(await createTaskRecord(db, 'crud', id, { ...input, title: 'Different retry' })).toEqual({
    status: 'conflict',
  });
  expect(await selectPlans(db, 'crud')).toEqual([plan]);
  expect(await readProgress(db, 'crud')).toMatchObject({ xp: 0 });
});

test('edit, complete, reopen, unlink and remove persist; stale edits and deletes cannot erase newer notes', async () => {
  const id = crypto.randomUUID();
  await createTaskRecord(db, 'edit', id, fields);
  expect(
    await editTaskRecord(
      db,
      'edit',
      id,
      { ...fields, title: 'Edited', notes: 'Newer note', dueDate: '' },
      0,
    ),
  ).toMatchObject({
    status: 'saved',
    task: { title: 'Edited', notes: 'Newer note', dueDate: '', version: 1 },
  });
  expect(await editTaskRecord(db, 'edit', id, { ...fields, notes: 'Older note' }, 0)).toEqual({
    status: 'conflict',
  });
  expect(await completeTaskRecord(db, 'edit', id, true)).toEqual({ status: 'saved' });
  expect(await selectTasks(db, 'edit')).toMatchObject([
    { completed: true, notes: 'Newer note', version: 2 },
  ]);
  expect(await completeTaskRecord(db, 'edit', id, false)).toEqual({ status: 'saved' });
  expect(await selectTasks(db, 'edit')).toMatchObject([{ completed: false, version: 3 }]);
  expect(await deleteTaskRecord(db, 'edit', id, 1)).toEqual({ status: 'conflict' });
  expect(await deleteTaskRecord(db, 'edit', id, 3)).toEqual({ status: 'saved' });
  expect(await selectTasks(db, 'edit')).toEqual([]);
  expect(await deleteTaskRecord(db, 'edit', id, 3)).toEqual({ status: 'unavailable' });
  expect(await readProgress(db, 'edit')).toMatchObject({ xp: 0 });
});

test('foreign/missing Plan references and every foreign task write reject without any private data', async () => {
  const [plan] = (await saveCatalogPlans(db, 'link-a', ['mext']))!.plans;
  const id = crypto.randomUUID();
  await createTaskRecord(db, 'link-a', id, { ...fields, planId: plan.id });
  for (const planId of [plan.id, crypto.randomUUID()]) {
    expect(
      await createTaskRecord(db, 'link-b', crypto.randomUUID(), { ...fields, planId }),
    ).toEqual({ status: 'unavailable' });
    expect(await editTaskRecord(db, 'link-b', id, { ...fields, planId }, 0)).toEqual({
      status: 'unavailable',
    });
  }
  expect(await editTaskRecord(db, 'link-b', id, fields, 0)).toEqual({ status: 'unavailable' });
  expect(await completeTaskRecord(db, 'link-b', id, true)).toEqual({ status: 'unavailable' });
  expect(await deleteTaskRecord(db, 'link-b', id, 0)).toEqual({ status: 'unavailable' });
  expect(await selectTasks(db, 'link-b')).toEqual([]);
  expect(await createTaskRecord(db, 'link-b', id, fields)).toEqual({ status: 'unavailable' });
  await db.prepare('UPDATE plans SET archived = 1 WHERE id = ?').bind(plan.id).run();
  expect(await selectTasks(db, 'link-a')).toMatchObject([
    { planId: plan.id, planArchived: true, completed: false },
  ]);
  expect(await editTaskRecord(db, 'link-a', id, { ...fields, planId: plan.id }, 0)).toMatchObject({
    status: 'saved',
  });
  expect(await editTaskRecord(db, 'link-a', id, fields, 1)).toMatchObject({
    status: 'saved',
    task: { planId: null, planArchived: null },
  });
});

test('invalid fields and database failures preserve confirmed task data', async () => {
  const id = crypto.randomUUID();
  await createTaskRecord(db, 'failure', id, fields);
  await expect(
    editTaskRecord(db, 'failure', id, { ...fields, dueDate: '2027-02-29' }, 0),
  ).rejects.toThrow();
  await expect(
    createTaskRecord(db, 'failure', crypto.randomUUID(), { ...fields, title: '' }),
  ).rejects.toThrow();
  for (const operation of ['INSERT', 'UPDATE', 'DELETE']) {
    await db
      .prepare(
        `CREATE TRIGGER fail_task BEFORE ${operation} ON tasks BEGIN SELECT RAISE(ABORT, 'controlled task failure'); END`,
      )
      .run();
    try {
      const result =
        operation === 'INSERT'
          ? createTaskRecord(db, 'failure', crypto.randomUUID(), fields)
          : operation === 'DELETE'
            ? deleteTaskRecord(db, 'failure', id, 0)
            : editTaskRecord(db, 'failure', id, { ...fields, notes: 'Lost?' }, 0);
      await expect(result).rejects.toThrow(/Failed query/);
      if (operation === 'UPDATE')
        await expect(completeTaskRecord(db, 'failure', id, true)).rejects.toThrow(/Failed query/);
      expect(await selectTasks(db, 'failure')).toMatchObject([{ id, ...fields, version: 0 }]);
    } finally {
      await db.prepare('DROP TRIGGER fail_task').run();
    }
  }
  expect(await readProgress(db, 'failure')).toMatchObject({ xp: 0 });
});

test('task limit rejects a new item but permits a duplicate retry, edit and removal', async () => {
  const first = crypto.randomUUID();
  await createTaskRecord(db, 'limit', first, fields);
  const inserts = Array.from({ length: 499 }, () =>
    db
      .prepare('INSERT INTO tasks (id, student_id, title, created_at) VALUES (?, ?, ?, ?)')
      .bind(crypto.randomUUID(), 'limit', 'Existing task', '2026-07-01'),
  );
  await db.batch(inserts);
  expect(await selectTasks(db, 'limit')).toHaveLength(500);
  expect(await createTaskRecord(db, 'limit', crypto.randomUUID(), fields)).toEqual({
    status: 'unavailable',
  });
  expect(await createTaskRecord(db, 'limit', first, fields)).toMatchObject({
    status: 'saved',
    task: { id: first },
  });
  expect(
    await editTaskRecord(db, 'limit', first, { ...fields, title: 'At limit' }, 0),
  ).toMatchObject({ status: 'saved' });
  expect(await deleteTaskRecord(db, 'limit', first, 1)).toEqual({ status: 'saved' });
  expect(await createTaskRecord(db, 'limit', crypto.randomUUID(), fields)).toMatchObject({
    status: 'saved',
  });
});

test('task ID reads keep ownership and list reads unchanged', async () => {
  const owner = 'task-scoped-owner',
    other = 'task-scoped-other';
  const id = crypto.randomUUID(),
    second = crypto.randomUUID();
  await createTaskRecord(db, owner, id, fields);
  await createTaskRecord(db, owner, second, fields);
  const all = await selectTasks(db, owner);
  expect(all).toHaveLength(2);
  expect(await selectTasks(db, owner, id)).toEqual(all.filter((task) => task.id === id));
  expect(await selectTasks(db, owner, second)).toEqual(all.filter((task) => task.id === second));
  expect(await selectTasks(db, other, id)).toEqual([]);
  expect(await selectTasks(db, owner, crypto.randomUUID())).toEqual([]);
  expect(await selectTasks(db, owner, '')).toEqual([]);
  expect(await selectTasks(db, owner)).toEqual(all);
});

test('task create/edit rereads use owner and ID SQL predicates, including unavailable and conflict results', async () => {
  const owner = 'task-write-scope',
    other = 'task-write-other';
  const id = crypto.randomUUID(),
    missing = crypto.randomUUID();
  await createTaskRecord(db, owner, crypto.randomUUID(), fields);
  await createTaskRecord(db, other, crypto.randomUUID(), fields);
  const queries: string[] = [];
  const binding = new Proxy(db, {
    get(target, key) {
      if (key === 'prepare')
        return (query: string) => {
          queries.push(query);
          return target.prepare(query);
        };
      return Reflect.get(target, key);
    },
  });
  const operations = [
    {
      run: () => createTaskRecord(binding, owner, id, fields),
      expected: { status: 'saved', task: { id, ...fields, version: 0 } },
    },
    {
      run: () => createTaskRecord(binding, owner, id, fields),
      expected: { status: 'saved', task: { id, ...fields, version: 0 } },
    },
    {
      run: () => createTaskRecord(binding, owner, id, { ...fields, title: 'Conflicting retry' }),
      expected: { status: 'conflict' },
    },
    {
      run: () => editTaskRecord(binding, owner, id, { ...fields, title: 'Scoped edit' }, 0),
      expected: { status: 'saved', task: { id, title: 'Scoped edit', version: 1 } },
    },
    { run: () => editTaskRecord(binding, owner, id, fields, 0), expected: { status: 'conflict' } },
    {
      run: () => createTaskRecord(binding, other, id, fields),
      expected: { status: 'unavailable' },
    },
    {
      run: () => editTaskRecord(binding, other, id, fields, 0),
      expected: { status: 'unavailable' },
    },
    {
      run: () => editTaskRecord(binding, owner, missing, fields, 0),
      expected: { status: 'unavailable' },
    },
    {
      run: () => editTaskRecord(binding, owner, '', fields, 0),
      expected: { status: 'unavailable' },
    },
  ] as const;
  for (const { run, expected } of operations) {
    queries.length = 0;
    const result = await run();
    if (expected.status === 'saved') expect(result).toMatchObject(expected);
    else expect(result).toEqual(expected);
    const reads = queries.filter((query) => /^select /i.test(query));
    expect(reads).toHaveLength(1);
    expect(reads[0]).toContain('where ("tasks"."student_id" = ? and "tasks"."id" = ?)');
  }
});
