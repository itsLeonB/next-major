import { migrateD1 } from './fixtures/migrate-d1';
import { disposeD1 } from './fixtures/dispose-d1';
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { createPrivate, editPrivate } from '../../src/db/private-opportunities.store.server';
import { recordCheck, writeNotes, readProgress } from '../../src/db/plans.store.server';
import { saveCatalogPlans, selectPlans, lookup } from './fixtures/static-plans';
import {
  privateDetails,
  privateSource,
} from '../../src/features/private-opportunities/private-opportunity';
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
let directory: string | undefined;
const details = privateDetails.parse({
  name: 'My community scholarship',
  type: 'scholarship',
  provider: '',
  country: 'japan',
  levels: [],
  url: '',
  summary: 'Personal <b>text</b>',
});
const input = {
  opportunityId: 'manual-test',
  details,
  targetDate: '2027-01-01',
  notes: 'Keep my work',
};
beforeAll(async () => {
  const path = (directory = await mkdtemp(join(tmpdir(), 'nextmajor-private-opportunities-')));
  expect((await migrateD1(path)).exitCode).toBe(0);
  proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  db = proxy.env.DB;
}, 60_000);
afterAll(() => disposeD1(proxy, directory));

test('private creation atomically opens one shared Plan on repeated and concurrent requests', async () => {
  const created = await Promise.all([1, 2, 3].map(() => createPrivate(db, 'a', input)));
  expect(
    created.every(
      (result) => result?.plan.id === created[0]?.plan.id && result?.status === 'saved',
    ),
  ).toBe(true);
  const [plan] = await selectPlans(db, 'a');
  expect(plan).toMatchObject({
    opportunityId: 'manual-test',
    notes: 'Keep my work',
    targetDate: '2027-01-01',
    privateVersion: 0,
    source: { name: 'My community scholarship', url: '' },
  });
  expect(await selectPlans(db, 'a')).toHaveLength(1);
  await recordCheck(db, 'a', plan.id, 'eligibility', true);
  await writeNotes(db, 'a', plan.id, 'Newer note', 0);
  const edit = {
    ...input,
    details: { ...details, name: 'Edited scholarship', url: 'http://example.org/' },
    planId: plan.id,
    version: 0,
    notesVersion: 1,
    notes: 'Newer note',
    expectedTargetDate: '2027-01-01',
  };
  expect(await editPrivate(db, 'a', edit)).toMatchObject({ status: 'saved' });
  expect((await selectPlans(db, 'a'))[0]).toMatchObject({
    id: plan.id,
    privateVersion: 1,
    notes: 'Newer note',
    checks: { eligibility: true },
    source: { name: 'Edited scholarship', url: 'http://example.org/' },
  });
  expect(await readProgress(db, 'a')).toMatchObject({ xp: 25 });
  await db.prepare("UPDATE plans SET archived=1,state='submitted' WHERE id=?").bind(plan.id).run();
  expect(await editPrivate(db, 'a', edit)).toMatchObject({ status: 'conflict' });
  expect(await editPrivate(db, 'a', { ...edit, version: 1, notesVersion: 2 })).toMatchObject({
    status: 'saved',
    plan: {
      state: 'submitted',
      archived: true,
      notes: 'Newer note',
      targetDate: '2027-01-01',
      progress: { completed: 1 },
    },
  });
  expect(await readProgress(db, 'a')).toMatchObject({ xp: 25 });
  await createPrivate(db, 'a', input); // Lost-response retry never overwrites later edits.
  expect((await selectPlans(db, 'a'))[0]).toMatchObject({
    source: { name: 'Edited scholarship' },
    state: 'submitted',
    archived: true,
  });
  expect(await selectPlans(db, 'b')).toHaveLength(0);
  expect(await editPrivate(db, 'b', edit)).toBeNull();
  expect(await saveCatalogPlans(db, 'b', ['manual-test'])).toBeNull();
  expect(await saveCatalogPlans(db, 'b', ['manual-test', 'mext'], true)).toBeNull();
  expect((await selectPlans(db, 'a'))[0]).toMatchObject({
    id: plan.id,
    source: { name: 'Edited scholarship' },
    notes: 'Newer note',
    targetDate: '2027-01-01',
  });
  expect(await lookup('manual-test')).toBeUndefined();
  const collision = async () => ({ ...(await lookup('mext'))!, id: 'manual-test' });
  expect(await saveCatalogPlans(db, 'b', ['manual-test'], false, collision)).toBeNull();
  expect((await selectPlans(db, 'a'))[0].source.name).toBe('Edited scholarship');
});

test('lost creation response keeps changed retries as conflicts until a versioned edit', async () => {
  const first = (await createPrivate(db, 'retry-owner', {
    ...input,
    opportunityId: 'manual-retry',
  }))!;
  const changed = {
    ...input,
    opportunityId: 'manual-retry',
    details: { ...details, name: 'Corrected draft', country: 'indonesia' },
    notes: 'Corrected notes',
    targetDate: '2028-02-29',
  };
  const retried = await createPrivate(db, 'retry-owner', changed);
  expect(retried).toMatchObject({
    status: 'conflict',
    plan: { opportunityId: 'manual-retry', source: { name: details.name }, notes: input.notes },
  });
  expect(retried!.plan.id).toBe(first.plan.id);
  expect(
    await createPrivate(db, 'retry-owner', { ...input, opportunityId: 'manual-retry' }),
  ).toMatchObject({ status: 'saved', plan: { id: first.plan.id } });
  expect(
    await editPrivate(db, 'retry-owner', {
      ...changed,
      planId: first.plan.id,
      version: first.plan.privateVersion,
      notesVersion: first.plan.notesVersion,
      expectedTargetDate: first.plan.targetDate,
    }),
  ).toMatchObject({
    status: 'saved',
    plan: {
      source: { name: 'Corrected draft', country: 'indonesia' },
      notes: 'Corrected notes',
      targetDate: '2028-02-29',
    },
  });
  expect(
    await createPrivate(db, 'retry-owner', { ...input, opportunityId: 'manual-retry' }),
  ).toMatchObject({
    status: 'conflict',
    plan: { source: { name: 'Corrected draft' }, privateVersion: 1 },
  });
  expect(await selectPlans(db, 'retry-owner')).toHaveLength(1);
});

test('foreign Plan references and stale notes cannot change a private source or Planner', async () => {
  const plan = (await createPrivate(db, 'foreign-a', {
    ...input,
    opportunityId: 'manual-foreign',
  }))!.plan;
  const other = (await saveCatalogPlans(db, 'foreign-a', ['mext']))!.plans[0];
  const edit = {
    ...input,
    opportunityId: 'manual-foreign',
    planId: other.id,
    version: 0,
    notesVersion: 0,
    expectedTargetDate: input.targetDate,
    details: { ...details, name: 'Must not change' },
  };
  expect(await editPrivate(db, 'foreign-a', edit)).toBeNull();
  await writeNotes(db, 'foreign-a', plan.id, 'Newer confirmed note', 0);
  expect(await editPrivate(db, 'foreign-a', { ...edit, planId: plan.id })).toMatchObject({
    status: 'conflict',
  });
  expect((await selectPlans(db, 'foreign-a', plan.id))[0]).toMatchObject({
    notes: 'Newer confirmed note',
    source: { name: details.name },
  });
});

test('only the owner can restore a private choice through its lifecycle, never a Catalog save', async () => {
  const owner = 'private-restore';
  const created = (await createPrivate(db, owner, { ...input, opportunityId: 'manual-restore' }))!
    .plan;
  await recordCheck(db, owner, created.id, 'eligibility', true);
  await editPrivate(db, owner, {
    ...input,
    opportunityId: 'manual-restore',
    planId: created.id,
    version: 0,
    notesVersion: 0,
    expectedTargetDate: input.targetDate,
    details: { ...details, name: 'Private restored source' },
  });
  const before = (await selectPlans(db, owner))[0];
  await db.prepare('UPDATE plans SET archived=1 WHERE id=?').bind(created.id).run();
  expect(await saveCatalogPlans(db, owner, ['manual-restore'])).toBeNull();
  expect(await saveCatalogPlans(db, owner, ['manual-restore', 'mext'], true)).toBeNull();
  expect(await selectPlans(db, owner)).toEqual([{ ...before, archived: true }]);
  const { changePlanLifecycle } = await import('../../src/db/lifecycle.store.server');
  await changePlanLifecycle(db, owner, created.id, { action: 'archive', archived: false });
  expect(await selectPlans(db, owner)).toEqual([before]);
  expect(await readProgress(db, owner)).toMatchObject({ xp: 25 });
  expect(
    await saveCatalogPlans(db, 'private-restore-stranger', ['manual-restore', 'mext'], true),
  ).toBeNull();
  expect(await selectPlans(db, 'private-restore-stranger')).toHaveLength(0);
});

test('private limit is atomic under concurrent creation, while retries still reopen a full Planner', async () => {
  await db.batch(
    Array.from({ length: 199 }, (_, index) => {
      const id = 'manual-limit-' + index;
      return db
        .prepare(
          'INSERT INTO plans (id,student_id,opportunity_id,last_source,logo_path,created_at) VALUES (?,?,?,?,?,?)',
        )
        .bind(
          crypto.randomUUID(),
          'limit',
          id,
          JSON.stringify(privateSource(id, details)),
          '/assets/discovery/majo-plan.svg',
          '2026-07-01',
        );
    }),
  );
  const results = await Promise.all(
    ['manual-limit-a', 'manual-limit-b'].map((opportunityId) =>
      createPrivate(db, 'limit', { ...input, opportunityId }),
    ),
  );
  expect(results.filter(Boolean)).toHaveLength(1);
  expect(await selectPlans(db, 'limit')).toHaveLength(200);
  const accepted = results.find(Boolean)!.plan;
  expect(
    await createPrivate(db, 'limit', { ...input, opportunityId: accepted.opportunityId }),
  ).toMatchObject({ status: 'saved', plan: { id: accepted.id } });
  expect(
    await createPrivate(db, 'limit', { ...input, opportunityId: 'manual-over-limit' }),
  ).toBeNull();
});

test('failed shared Plan writes roll back private creation and edits', async () => {
  await db
    .prepare(
      "CREATE TRIGGER fail_private_plan BEFORE INSERT ON plans WHEN NEW.student_id='failure' BEGIN SELECT RAISE(ABORT,'private plan failure'); END",
    )
    .run();
  try {
    await expect(
      createPrivate(db, 'failure', { ...input, opportunityId: 'manual-failure' }),
    ).rejects.toThrow();
  } finally {
    await db.prepare('DROP TRIGGER fail_private_plan').run();
  }
  expect(await selectPlans(db, 'failure')).toHaveLength(0);
  const plan = (await createPrivate(db, 'failure', {
    ...input,
    opportunityId: 'manual-failure',
    details: { ...details, name: 'After rollback' },
  }))!.plan;
  expect(plan.source.name).toBe('After rollback');
  await db
    .prepare(
      "CREATE TRIGGER fail_private_edit BEFORE UPDATE ON plans WHEN NEW.student_id='failure' BEGIN SELECT RAISE(ABORT,'private edit failure'); END",
    )
    .run();
  try {
    await expect(
      editPrivate(db, 'failure', {
        ...input,
        opportunityId: 'manual-failure',
        planId: plan.id,
        version: 0,
        notesVersion: 0,
        expectedTargetDate: input.targetDate,
      }),
    ).rejects.toThrow();
  } finally {
    await db.prepare('DROP TRIGGER fail_private_edit').run();
  }
  expect((await selectPlans(db, 'failure'))[0]).toMatchObject({
    privateVersion: 0,
    source: { name: 'After rollback' },
  });
});
