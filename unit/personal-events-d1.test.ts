import { test, expect, beforeAll, afterAll } from 'bun:test';
import { mkdir, mkdtemp, readdir, readFile, writeFile, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { createEventRecord, selectEvents, editEventRecord, deleteEventRecord } from '../src/features/calendar/personal-events.store.server';
import { saveCatalogPlans, selectPlans, readProgress } from '../src/features/plans/plans.store.server';
import { importOpportunity } from '../scripts/import-opportunity';
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;
beforeAll(async () => {
  await mkdir('/tmp/next-major-spec-1', { recursive: true });
  const path = await mkdtemp('/tmp/next-major-spec-1/issue-11-d1-');
  const baseline = join(path,'baseline'); await mkdir(baseline);
  for (const file of (await readdir('drizzle')).filter(file => file.endsWith('.sql'))) {
    if (!(await readFile('drizzle/' + file,'utf8')).includes('CREATE TABLE `personal_events`')) await cp('drizzle/' + file,join(baseline,file));
  }
  const config = JSON.parse(await readFile('wrangler.jsonc','utf8')); config.d1_databases[0].migrations_dir = baseline;
  const configPath = join(path,'wrangler.json'); await writeFile(configPath,JSON.stringify(config));
  const migrate = (extra: string[] = []) => Bun.spawnSync(['bunx','wrangler','d1','migrations','apply','nextmajor-local','--local','--persist-to',path,'--force',...extra]);
  expect(migrate(['--config',configPath]).exitCode).toBe(0);
  proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } }); db = proxy.env.DB;
  await importOpportunity(db);
  await saveCatalogPlans(db,'populated-event-migration',['mext']);
  const retained = await db.prepare('SELECT * FROM plans').all();
  expect(migrate().exitCode).toBe(0);
  expect(migrate().exitCode).toBe(0);
  expect((await db.prepare('SELECT * FROM plans').all()).results).toEqual(retained.results);
  expect((await db.prepare('PRAGMA foreign_key_check').all()).results).toEqual([]);
  expect(await selectEvents(db,'populated-event-migration')).toEqual([]);
}, 60_000);
afterAll(async () => { await proxy?.dispose(); });
const fields = { title: 'Education fair', date: '2028-02-29', endDate: '2028-03-01', allDay: false, time: '23:00', endTime: '01:30', planId: null, location: 'Hall & online', notes: '日本語 <b>literal</b>\nBring a CV.', url: 'https://example.org/fair' };
test('event create and repeat reload one owner record, with no Plan or XP changes', async () => {
  const [plan] = (await saveCatalogPlans(db, 'event-crud', ['mext']))!.plans;
  const id = crypto.randomUUID(), input = { ...fields, planId: plan.id };
  for (const result of await Promise.all([1,2,3].map(() => createEventRecord(db, 'event-crud', id, input)))) expect(result).toMatchObject({ status: 'saved', event: { id, ...input, version: 0 } });
  expect(await selectEvents(db, 'event-crud')).toMatchObject([{ id, ...input, version: 0 }]);
  expect(await selectEvents(db, 'event-other')).toEqual([]);
  expect(await createEventRecord(db, 'event-crud', id, { ...input, notes: 'Different retry' })).toEqual({ status: 'conflict' });
  expect(await selectPlans(db, 'event-crud')).toEqual([plan]);
  expect(await readProgress(db, 'event-crud')).toMatchObject({ xp: 0 });
});
test('edits/unlink/removal persist and same-version races cannot erase a newer event', async () => {
  const id = crypto.randomUUID();
  await createEventRecord(db,'event-edit',id,fields);
  const results = await Promise.all(Array.from({ length: 12 }, (_, index) => editEventRecord(db,'event-edit',id,{ ...fields,notes: `Winner ${index}` },0)));
  expect(results.filter(result => result.status === 'saved')).toHaveLength(1);
  expect(results.filter(result => result.status === 'conflict')).toHaveLength(11);
  const [winner] = await selectEvents(db,'event-edit');
  expect(winner!.version).toBe(1);
  expect(await deleteEventRecord(db,'event-edit',id,0)).toEqual({ status: 'conflict' });
  expect(await editEventRecord(db,'event-edit',id,{ ...fields,notes: 'Older' },0)).toEqual({ status: 'conflict' });
  expect(await selectEvents(db,'event-edit')).toEqual([winner!]);
  expect(await editEventRecord(db,'event-edit',id,{ ...fields,allDay: true,time: '',endTime: '',date: '2029-01-01',endDate: '2029-01-01' },1)).toMatchObject({ status: 'saved',event: { id,allDay: true,time: '',version: 2,date: '2029-01-01' } });
  expect(await deleteEventRecord(db,'event-edit',id,2)).toEqual({ status: 'saved' });
  expect(await deleteEventRecord(db,'event-edit',id,2)).toEqual({ status: 'unavailable' });
  expect(await selectEvents(db,'event-edit')).toEqual([]);
});
test('every foreign event/Plan reference rejects, including direct SQL owner FK changes', async () => {
  const [plan] = (await saveCatalogPlans(db,'event-a',['mext']))!.plans;
  const id = crypto.randomUUID(); await createEventRecord(db,'event-a',id,{ ...fields,planId: plan.id });
  for (const planId of [plan.id,crypto.randomUUID()]) {
    expect(await createEventRecord(db,'event-b',crypto.randomUUID(),{ ...fields,planId })).toEqual({ status: 'unavailable' });
    expect(await editEventRecord(db,'event-b',id,{ ...fields,planId },0)).toEqual({ status: 'unavailable' });
  }
  expect(await createEventRecord(db,'event-b',id,fields)).toEqual({ status: 'unavailable' });
  expect(await editEventRecord(db,'event-b',id,fields,0)).toEqual({ status: 'unavailable' });
  expect(await deleteEventRecord(db,'event-b',id,0)).toEqual({ status: 'unavailable' });
  expect(await selectEvents(db,'event-b')).toEqual([]);
  await expect(db.prepare('UPDATE personal_events SET student_id = ? WHERE id = ?').bind('event-b',id).run()).rejects.toThrow(/FOREIGN KEY/);
  await expect(db.prepare('INSERT INTO personal_events (id,student_id,plan_id,title,date,end_date,all_day,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),'event-b',plan.id,'Foreign','2028-02-29','2028-02-29',1,'2026-07-01').run()).rejects.toThrow(/FOREIGN KEY/);
  await db.prepare('UPDATE plans SET archived = 1 WHERE id = ?').bind(plan.id).run();
  expect(await editEventRecord(db,'event-a',id,{ ...fields,planId: plan.id },0)).toMatchObject({ status: 'saved' });
  expect(await editEventRecord(db,'event-a',id,fields,1)).toMatchObject({ status: 'saved',event: { planId: null,version: 2 } });
});
test('invalid writes and database insert/edit/delete failures retain confirmed data', async () => {
  const id = crypto.randomUUID(); await createEventRecord(db,'event-failure',id,fields);
  await expect(editEventRecord(db,'event-failure',id,{ ...fields,date: '2027-02-29' },0)).rejects.toThrow();
  for (const operation of ['INSERT','UPDATE','DELETE']) {
    await db.prepare(`CREATE TRIGGER fail_event BEFORE ${operation} ON personal_events BEGIN SELECT RAISE(ABORT, 'controlled event failure'); END`).run();
    try {
      await expect(operation === 'INSERT' ? createEventRecord(db,'event-failure',crypto.randomUUID(),fields) : operation === 'UPDATE' ? editEventRecord(db,'event-failure',id,{ ...fields,notes: 'Lost?' },0) : deleteEventRecord(db,'event-failure',id,0)).rejects.toThrow(/Failed query/);
      expect(await selectEvents(db,'event-failure')).toMatchObject([{ id,...fields,version: 0 }]);
    } finally { await db.prepare('DROP TRIGGER fail_event').run(); }
  }
});
test('concurrent event cap is 500; retries, edits and removal still work at the limit', async () => {
  const first = crypto.randomUUID(); await createEventRecord(db,'event-cap',first,fields);
  await db.batch(Array.from({ length: 498 }, () => db.prepare('INSERT INTO personal_events (id,student_id,title,date,end_date,all_day,created_at) VALUES (?,?,?,?,?,?,?)').bind(crypto.randomUUID(),'event-cap','Existing','2028-01-01','2028-01-01',1,'2026-07-01')));
  const results = await Promise.all(Array.from({ length: 12 }, () => createEventRecord(db,'event-cap',crypto.randomUUID(),fields)));
  expect(results.filter(result => result.status === 'saved')).toHaveLength(1);
  expect(results.filter(result => result.status === 'unavailable')).toHaveLength(11);
  expect(await selectEvents(db,'event-cap')).toHaveLength(500);
  expect(await createEventRecord(db,'event-cap',first,fields)).toMatchObject({ status: 'saved' });
  expect(await editEventRecord(db,'event-cap',first,{ ...fields,title: 'At cap' },0)).toMatchObject({ status: 'saved' });
  expect(await deleteEventRecord(db,'event-cap',first,1)).toEqual({ status: 'saved' });
  expect(await createEventRecord(db,'event-cap',crypto.randomUUID(),fields)).toMatchObject({ status: 'saved' });
});
test('Catalog update, retirement and repeated imports preserve events, links, plans, tasks and all public source fields', async () => {
  const { createTaskRecord,selectTasks } = await import('../src/features/tasks/tasks.store.server');
  const { readFile } = await import('node:fs/promises');
  const programs = JSON.parse(await readFile('assets/programs.json','utf8'));
  const [plan] = (await saveCatalogPlans(db,'event-retention',['mext']))!.plans;
  await createEventRecord(db,'event-retention',crypto.randomUUID(),{ ...fields,planId: plan.id });
  await createTaskRecord(db,'event-retention',crypto.randomUUID(),{ title: 'Retain task',notes: 'Keep',dueDate: '2028-02-29',planId: plan.id,completed: false });
  const before = { events: await selectEvents(db,'event-retention'),plans: await selectPlans(db,'event-retention'),tasks: await selectTasks(db,'event-retention') };
  await importOpportunity(db);
  expect(await selectEvents(db,'event-retention')).toEqual(before.events);
  await db.prepare('DELETE FROM catalog_opportunities WHERE id = ?').bind('mext').run();
  expect(await selectPlans(db,'event-retention')).toMatchObject([{ id: plan.id,source: { name: before.plans[0]!.source.name } }]);
  expect(await selectEvents(db,'event-retention')).toEqual(before.events);
  await importOpportunity(db); await importOpportunity(db);
  expect(await selectEvents(db,'event-retention')).toEqual(before.events);
  expect(await selectPlans(db,'event-retention')).toEqual(before.plans);
  expect(await selectTasks(db,'event-retention')).toEqual(before.tasks);
  const rows = await db.prepare('SELECT source FROM catalog_opportunities ORDER BY id').all<{ source: string }>();
  expect(rows.results.map(row => JSON.parse(row.source))).toEqual([...programs].sort((a,b) => a.id.localeCompare(b.id)));
});
test('Calendar and event links use the landed private Opportunity Plan contract, not the public Catalog', async () => {
  const { createPrivate } = await import('../src/features/private-opportunities/private-opportunities.store.server');
  const { personalDates } = await import('../src/features/calendar/private-calendar');
  const plan = (await createPrivate(db,'private-event-owner',{ opportunityId: 'manual-' + crypto.randomUUID(),details: { name: 'My private grant',type: 'scholarship',provider: 'Private provider',country: 'indonesia',levels: ['S2'],url: '',summary: '' },notes: 'Private Plan note',targetDate: '2028-02-29' }))!.plan;
  const id = crypto.randomUUID();
  expect(await createEventRecord(db,'private-event-owner',id,{ ...fields,planId: plan.id })).toMatchObject({ status: 'saved' });
  expect(await createEventRecord(db,'private-other',crypto.randomUUID(),{ ...fields,planId: plan.id })).toEqual({ status: 'unavailable' });
  await importOpportunity(db);
  const dates = personalDates(await selectPlans(db,'private-event-owner'),[],await selectEvents(db,'private-event-owner'),'en');
  expect(dates).toHaveLength(2);
  expect(dates.every(date => date.plan?.source.name === 'My private grant')).toBe(true);
  expect(await selectEvents(db,'private-other')).toEqual([]);
  expect((await db.prepare('SELECT id FROM catalog_opportunities WHERE id = ?').bind(plan.opportunityId).all()).results).toEqual([]);
});
