import { afterAll, beforeAll, expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { buildCatalog } from '../../scripts/build-catalog';
import type { PublicOpportunity } from '../../src/features/catalog/source';
import { createPrivate } from '../../src/db/private-opportunities.store.server';
import { changePlanLifecycle } from '../../src/db/lifecycle.store.server';
import { createTaskRecord, selectTasks } from '../../src/db/tasks.store.server';
import {
  changeCatalogTarget,
  recordCheck,
  writeNotes,
  readProgress,
  saveCatalogPlans,
  selectPlans,
} from '../../src/db/plans.store.server';
import { migrateD1 } from './fixtures/migrate-d1';

const path = await mkdtemp(join(tmpdir(), 'catalog-plans-'));
const catalog = new Map<string, PublicOpportunity>();
const lookup = async (id: string) => catalog.get(id);
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
beforeAll(async () => {
  expect((await migrateD1(path)).exitCode).toBe(0);
  proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  db = proxy.env.DB;
  expect(
    (await db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'catalog_%'").all()).results,
  ).toEqual([]);
  const source = join(path, 'catalog');
  await cp('assets/catalog', source, { recursive: true });
  await cp('tests/fixtures/catalog-rounds', source, { recursive: true });
  await buildCatalog(source, join(source, 'generated'));
  const index = await Bun.file(join(source, 'generated/v1/discovery.json')).json();
  for (const { id } of index.entries)
    catalog.set(
      id,
      (await Bun.file(join(source, 'generated/v1', index.version, id + '.json')).json()).card,
    );
}, 60_000);
afterAll(async () => {
  await proxy?.dispose();
  await rm(path, { recursive: true, force: true });
});

const save = (student: string, ...ids: string[]) =>
  saveCatalogPlans(db, student, ids, ids.length > 1, lookup);
const list = (student: string) => selectPlans(db, student, undefined, lookup);

test('only published targets can start public Plans; comparison saves are atomic and owner scoped', async () => {
  expect(await save('a', 'oxford-university', 'unknown')).toBeNull();
  expect(await save('a', 'manual-other')).toBeNull();
  expect(await list('a')).toEqual([]);
  const [first, repeated] = await Promise.all([
    save('a', 'oxford-university', 'clarendon'),
    save('a', 'clarendon'),
  ]);
  expect(first?.plans[0]).toMatchObject({
    source: { name: 'University of Oxford' },
    unavailable: false,
  });
  expect(first?.plans[1].id).toBe(repeated?.plans[0].id);
  expect(await list('a')).toHaveLength(2);
  expect(await list('b')).toEqual([]);
});

const refine = (student: string, planId: string, opportunityId: string, roundId?: string) =>
  changeCatalogTarget(db, student, { planId, opportunityId, roundId }, lookup);

test('only the owner can refine a University to a related admission and scoped Round without losing work', async () => {
  const student = 'owner';
  const [university, other, funding] = (await save(
    student,
    'oxford-university',
    'sample-university',
    'clarendon',
  ))!.plans;
  const { id } = university;
  await recordCheck(db, student, id, 'cv', true);
  await writeNotes(db, student, id, 'Private draft', 0);
  await changePlanLifecycle(db, student, id, { action: 'target', targetDate: '2030-04-01' });
  await createTaskRecord(db, student, crypto.randomUUID(), {
    planId: id,
    title: 'Send CV',
    notes: '',
    dueDate: '',
    completed: false,
  });
  for (const rejected of [
    refine('stranger', id, 'oxford-graduate'),
    refine(student, other.id, 'oxford-graduate'),
    refine(student, id, 'clarendon'),
    refine(student, funding.id, 'oxford-graduate'),
    refine(student, id, 'oxford-graduate', '2030'),
  ]) {
    expect(await rejected).toBe(false);
  }
  expect(await refine(student, id, 'oxford-graduate', '2024')).toBe(true);
  const work = {
    id,
    opportunityId: 'oxford-graduate',
    notes: 'Private draft',
    targetDate: '2030-04-01',
    progress: { completed: 1 },
    awardedChecks: { cv: true },
    round: { id: '2024', name: 'Sample 2024 admission' },
  };
  const read = async () => (await list(student)).find((plan) => plan.id === id);
  expect(await read()).toMatchObject(work);
  expect(await selectTasks(db, student)).toMatchObject([{ planId: id, title: 'Send CV' }]);
  expect(await recordCheck(db, student, id, 'cv', true)).toMatchObject({ gained: 0 });
  expect(await readProgress(db, student)).toMatchObject({ xp: 45 });
  const current = catalog.get('oxford-graduate')!;
  try {
    catalog.set(current.id, { ...current, name: 'Updated admissions' });
    expect(await read()).toMatchObject({
      ...work,
      source: { name: 'Updated admissions' },
      unavailable: false,
    });
    catalog.delete(current.id);
    expect(await read()).toMatchObject({
      ...work,
      source: { name: 'Oxford graduate admissions' },
      unavailable: true,
    });
    expect(await save('stranger', current.id)).toBeNull();
  } finally {
    catalog.set(current.id, current);
  }
});

test('archived Plans reject direct target and Round changes without losing private work or XP', async () => {
  const student = 'archived-refinement';
  const [plan] = (await save(student, 'oxford-university'))!.plans;
  await writeNotes(db, student, plan.id, 'Keep my draft', 0);
  await recordCheck(db, student, plan.id, 'cv', true);
  await changePlanLifecycle(db, student, plan.id, { action: 'archive', archived: true });
  expect(await refine(student, plan.id, 'oxford-graduate', '2024')).toBe(false);
  expect(await refine(student, plan.id, 'oxford-university')).toBe(false);
  expect(await list(student)).toMatchObject([
    {
      id: plan.id,
      opportunityId: 'oxford-university',
      archived: true,
      notes: 'Keep my draft',
      checks: { cv: true },
    },
  ]);
  expect(await readProgress(db, student)).toMatchObject({ xp: 10, compared: false });
});

test('archiving after target validation starts still blocks the refinement write', async () => {
  const student = 'archive-during-refinement';
  const [plan] = (await save(student, 'oxford-university'))!.plans;
  const refined = await changeCatalogTarget(
    db,
    student,
    { planId: plan.id, opportunityId: 'oxford-graduate' },
    async (id) => {
      if (id === 'oxford-graduate')
        await changePlanLifecycle(db, student, plan.id, { action: 'archive', archived: true });
      return lookup(id);
    },
  );
  expect(refined).toBe(false);
  expect(await list(student)).toMatchObject([
    { id: plan.id, opportunityId: 'oxford-university', archived: true },
  ]);
  expect(await readProgress(db, student)).toMatchObject({ xp: 0, compared: false });
});

function beforeSaveBatch(action: () => Promise<void>) {
  let pending = true;
  return new Proxy(db, {
    get(target, key) {
      if (key === 'batch')
        return async (statements: D1PreparedStatement[]) => {
          if (pending) {
            pending = false;
            await action();
          }
          return target.batch(statements);
        };
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

test('Save restores a University Plan refined and archived just before the comparison write', async () => {
  const student = 'refine-archive-save';
  const [{ id }] = (await save(student, 'oxford-university'))!.plans;
  await writeNotes(db, student, id, 'Private draft', 0);
  await recordCheck(db, student, id, 'cv', true);
  await createTaskRecord(db, student, crypto.randomUUID(), {
    planId: id,
    title: 'Send CV',
    notes: '',
    dueDate: '',
    completed: false,
  });
  const interleaved = beforeSaveBatch(async () => {
    expect(await refine(student, id, 'oxford-graduate', '2024')).toBe(true);
    expect(
      await changePlanLifecycle(db, student, id, { action: 'archive', archived: true }),
    ).toMatchObject({ found: true });
  });
  const result = await saveCatalogPlans(
    interleaved,
    student,
    ['oxford-graduate', 'clarendon'],
    true,
    lookup,
  );
  expect(result).toMatchObject({
    gained: 20,
    plans: [
      {
        id,
        opportunityId: 'oxford-graduate',
        archived: false,
        unavailable: false,
        round: { id: '2024' },
        notes: 'Private draft',
        progress: { completed: 1 },
        awardedChecks: { cv: true },
      },
      { opportunityId: 'clarendon', archived: false },
    ],
  });
  expect(await list(student)).toContainEqual(result!.plans[0]);
  expect(await selectTasks(db, student)).toMatchObject([{ planId: id, title: 'Send CV' }]);
  expect(await readProgress(db, student)).toMatchObject({ xp: 30, compared: true });
});

test('a competing Save of a different kind blocks the entire comparison and its XP', async () => {
  const id = 'oxford-graduate';
  const university = catalog.get('oxford-university')!;
  for (const archived of [false, true]) {
    const student = `competing-kind-${archived}`;
    const interleaved = beforeSaveBatch(async () => {
      const other = await saveCatalogPlans(db, student, [id], false, async () => ({
        ...university,
        id,
      }));
      if (archived)
        await changePlanLifecycle(db, student, other!.plans[0].id, { action: 'archive', archived });
    });
    expect(
      await saveCatalogPlans(interleaved, student, ['clarendon', id], true, lookup),
    ).toBeNull();
    expect(await list(student)).toMatchObject([
      { opportunityId: id, kind: 'university', unavailable: true, archived },
    ]);
    expect(await readProgress(db, student)).toMatchObject({ xp: 0, compared: false });
  }
});

test('Save cannot accept an archived Plan moved to its target after the initial read', async () => {
  const student = 'archived-save-race';
  const [plan] = (await save(student, 'oxford-university'))!.plans;
  await writeNotes(db, student, plan.id, 'Private archived draft', 0);
  await recordCheck(db, student, plan.id, 'cv', true);
  await changePlanLifecycle(db, student, plan.id, { action: 'target', targetDate: '2030-04-01' });
  await createTaskRecord(db, student, crypto.randomUUID(), {
    planId: plan.id,
    title: 'Keep archived task',
    notes: '',
    dueDate: '',
    completed: false,
  });
  await changePlanLifecycle(db, student, plan.id, { action: 'archive', archived: true });
  let refined: boolean | undefined;
  const interleaved = beforeSaveBatch(async () => {
    refined = await refine(student, plan.id, 'oxford-graduate', '2024');
  });
  const result = await saveCatalogPlans(
    interleaved,
    student,
    ['oxford-graduate', 'clarendon'],
    true,
    lookup,
  );
  expect(refined).toBe(false);
  expect(result).toMatchObject({
    gained: 20,
    plans: [
      { opportunityId: 'oxford-graduate', archived: false, unavailable: false },
      { opportunityId: 'clarendon', archived: false, unavailable: false },
    ],
  });
  expect(result?.plans.every((saved) => saved.id !== plan.id)).toBe(true);
  expect((await list(student)).find((saved) => saved.id === plan.id)).toMatchObject({
    opportunityId: 'oxford-university',
    archived: true,
    notes: 'Private archived draft',
    targetDate: '2030-04-01',
    checks: { cv: true },
    progress: { completed: 1 },
  });
  expect(await selectTasks(db, student)).toMatchObject([
    { planId: plan.id, title: 'Keep archived task' },
  ]);
  expect(await readProgress(db, student)).toMatchObject({ xp: 45, compared: true });
  expect(await list('archived-save-stranger')).toEqual([]);
});

test('private Opportunities cannot become public targets or enter a public comparison', async () => {
  const privatePlan = await createPrivate(db, 'private', {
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
  expect(await refine('private', privatePlan!.plan.id, 'oxford-graduate')).toBe(false);
  expect(await save('private', 'manual-own', 'clarendon')).toBeNull();
  expect(await list('private')).toMatchObject([{ isPrivate: true, notes: 'Secret' }]);
  expect(await list('stranger')).toEqual([]);
});

test('submitted, archived and competing Plans keep their identity across Round changes', async () => {
  const student = 'duplicate';
  const [university, admission] = (await save(student, 'oxford-university', 'oxford-graduate'))!
    .plans;
  const { id } = admission;
  expect(await refine(student, id, 'oxford-graduate', '2024')).toBe(true);
  await changePlanLifecycle(db, student, id, {
    action: 'submit',
    submittedAt: '2024-01-01',
    timeZone: 'UTC',
    confirmed: true,
  });
  await changePlanLifecycle(db, student, id, { action: 'archive', archived: true });
  expect(await refine(student, university.id, 'oxford-graduate')).toBe(false);
  expect(await refine(student, id, 'oxford-graduate')).toBe(false);
  const reopened = await save(student, 'oxford-graduate');
  expect(reopened?.plans[0]).toMatchObject({
    id,
    state: 'submitted',
    archived: false,
    round: { id: '2024' },
  });
  expect(await refine(student, id, 'oxford-graduate')).toBe(true);
  expect(await list(student)).toHaveLength(2);
  expect((await list(student)).find((plan) => plan.id === id)?.round).toBeUndefined();
  const [first] = (await save('race', 'oxford-university'))!.plans;
  await Promise.all([refine('race', first.id, 'oxford-graduate'), save('race', 'oxford-graduate')]);
  expect(
    (await list('race')).filter((plan) => plan.opportunityId === 'oxford-graduate'),
  ).toHaveLength(1);
});
