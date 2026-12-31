import { migrateD1 } from './fixtures/migrate-d1';
import { test, expect } from 'bun:test';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { buildCatalog } from '../../scripts/build-catalog';
import { recordCheck, writeNotes, readProgress } from '../../src/db/plans.store.server';
import { saveCatalogPlans, selectPlans } from './fixtures/static-plans';
import { changePlanLifecycle } from '../../src/db/lifecycle.store.server';
import { createTaskRecord, selectTasks } from '../../src/db/tasks.store.server';
import { createEventRecord, selectEvents } from '../../src/db/personal-events.store.server';
import { createPrivate } from '../../src/db/private-opportunities.store.server';
import { privateDetails } from '../../src/features/private-opportunities/private-opportunity';
import { personalDates } from '../../src/features/calendar/private-calendar';
import { calendarICS } from '../../src/features/calendar/calendar-download';
import { planSummary } from '../../src/features/plans/plan-download';

test('static update and retirement retain the original snapshot, linked work and personal dates', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-retirement-'));
  const migrate = async () => expect((await migrateD1(path)).exitCode).toBe(0);
  await migrate();
  const proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  const db = proxy.env.DB;
  try {
    const plan = (await saveCatalogPlans(db, 'retirement-owner', ['mext']))!.plans[0]!;
    await recordCheck(db, 'retirement-owner', plan.id, 'eligibility', true);
    await writeNotes(db, 'retirement-owner', plan.id, 'Keep 日本語 notes', 0);
    await changePlanLifecycle(db, 'retirement-owner', plan.id, {
      action: 'target',
      targetDate: '2027-03-14',
    });
    await createTaskRecord(db, 'retirement-owner', crypto.randomUUID(), {
      planId: plan.id,
      title: 'Linked task',
      notes: 'Task notes',
      dueDate: '2027-03-13',
      completed: false,
    });
    await createEventRecord(db, 'retirement-owner', crypto.randomUUID(), {
      planId: plan.id,
      title: 'Linked event',
      date: '2027-03-12',
      endDate: '2027-03-12',
      allDay: true,
      time: '',
      endTime: '',
      location: 'Hall',
      notes: 'Event notes',
      url: 'https://example.org/',
    });
    await createPrivate(db, 'retirement-owner', {
      opportunityId: 'manual-retained',
      details: privateDetails.parse({
        name: 'Private choice',
        type: 'scholarship',
        country: 'japan',
        levels: [],
        url: '',
        summary: 'Owner only',
        provider: '',
      }),
      notes: 'Private notes',
      targetDate: '2027-03-15',
    });
    await db
      .prepare(
        "INSERT INTO study_profiles VALUES ('retirement-owner', 'Student', 'S2', 'Science', '[\"japan\"]', 2)",
      )
      .run();
    await db
      .prepare("INSERT INTO student_preferences VALUES ('retirement-owner', 'en', 1, 3)")
      .run();
    const privateRows = async () =>
      Promise.all(
        [
          'plans',
          'tasks',
          'personal_events',
          'awards',
          'study_profiles',
          'student_preferences',
        ].map(
          async (table) =>
            (await db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()).results,
        ),
      );
    const privateBefore = await privateRows();
    const linkedTasks = await selectTasks(db, 'retirement-owner'),
      linkedEvents = await selectEvents(db, 'retirement-owner');
    const source = join(path, 'source'),
      output = join(path, 'output');
    await cp('assets/catalog', source, {
      recursive: true,
      filter: (file) => !file.endsWith('/generated'),
    });
    const file = join(source, 'scholarships/mext/opportunity.yaml');
    await writeFile(
      file,
      (await Bun.file(file).text()).replace(/^name: .*/m, 'name: Reviewed MEXT'),
    );
    await buildCatalog(source, output);
    const updated = async (id: string) => {
      const index = await Bun.file(join(output, 'v2/discovery.json')).json();
      const detail = await Bun.file(join(output, 'v2', index.version, id + '.json')).json();
      expect(detail.version).toBe(index.version);
      return detail.card;
    };
    const [current] = await selectPlans(db, 'retirement-owner', plan.id, updated);
    expect(current).toMatchObject({
      source: { name: 'Reviewed MEXT' },
      notes: 'Keep 日本語 notes',
      notesVersion: 1,
      checks: { eligibility: true },
      progress: { completed: 1 },
      targetDate: '2027-03-14',
    });
    await writeFile(file, 'name: Invalid release');
    await expect(buildCatalog(source, output)).rejects.toThrow();
    expect(await selectPlans(db, 'retirement-owner', plan.id, updated)).toEqual([current]);
    const progress = await readProgress(db, 'retirement-owner');
    const retired = async () => undefined;
    const [last] = await selectPlans(db, 'retirement-owner', plan.id, retired);
    expect(await privateRows()).toEqual(privateBefore);
    expect(await selectTasks(db, 'retirement-owner')).toEqual(linkedTasks);
    expect(await selectEvents(db, 'retirement-owner')).toEqual(linkedEvents);
    const dates = personalDates([last!], linkedTasks, linkedEvents);
    expect(dates.map((event) => event.start).sort()).toEqual([
      '2027-03-12',
      '2027-03-13',
      '2027-03-14',
    ]);
    const calendar = calendarICS(dates).replace(/\r\n[ \t]/g, '');
    expect(calendar).toContain('SUMMARY:Personal target: Japanese Government (MEXT) Scholarship');
    expect(calendar).toContain('DTSTART;VALUE=DATE:20270314\r\nDTEND;VALUE=DATE:20270315');
    expect(calendar).toContain('SUMMARY:Personal task: Linked task');
    expect(calendar).toContain('SUMMARY:Personal event: Linked event');
    const summary = planSummary(last!, linkedTasks);
    expect(summary).toContain('Japanese Government (MEXT) Scholarship\nJapan | Scholarship');
    expect(summary).toContain('Personal target: 14 Mar 2027 (not an official deadline)');
    expect(summary).toContain('[x] Review official requirements');
    expect(summary).toContain('[ ] Linked task · 13 Mar 2027');
    expect(summary).toContain('Keep 日本語 notes');
    expect(summary).not.toContain('Private notes');
    expect(await privateRows()).toEqual(privateBefore);
    expect(last).toEqual({ ...current!, source: plan.source, rounds: [], unavailable: true });
    expect(personalDates([last!], [], [])).toMatchObject([
      {
        start: '2027-03-14',
        plan: {
          source: { name: 'Japanese Government (MEXT) Scholarship' },
          country: { en: 'Japan' },
        },
      },
    ]);
    expect(await readProgress(db, 'retirement-owner')).toEqual(progress);
    expect(await selectPlans(db, 'other-owner', plan.id)).toEqual([]);
    expect(
      calendarICS(personalDates(await selectPlans(db, 'other-owner', plan.id), [], [])),
    ).not.toContain('BEGIN:VEVENT');
    expect(await saveCatalogPlans(db, 'new-owner', ['mext'], false, retired)).toBeNull();
    expect(await saveCatalogPlans(db, 'retirement-owner', ['mext'], false, retired)).toBeNull();
    await changePlanLifecycle(db, 'retirement-owner', plan.id, {
      action: 'submit',
      submittedAt: '2026-07-01',
      timeZone: 'Asia/Jakarta',
      confirmed: true,
    });
    await changePlanLifecycle(db, 'retirement-owner', plan.id, {
      action: 'archive',
      archived: true,
    });
    const [archived] = await selectPlans(db, 'retirement-owner', plan.id, retired);
    expect(archived).toMatchObject({
      state: 'submitted',
      submittedAt: '2026-07-01',
      archived: true,
      notes: 'Keep 日本語 notes',
      country: { en: 'Japan' },
    });
    expect(planSummary(archived!, linkedTasks)).toContain(
      'Status: Submission recorded on 1 Jul 2026',
    );
    expect(planSummary(archived!, linkedTasks)).toContain('Keep 日本語 notes');
    expect(calendarICS(personalDates([archived!], linkedTasks, linkedEvents))).not.toContain(
      'SUMMARY:Personal target:',
    );
    await changePlanLifecycle(db, 'retirement-owner', plan.id, {
      action: 'archive',
      archived: false,
    });
    expect((await selectPlans(db, 'retirement-owner', plan.id))[0]).toMatchObject({
      unavailable: false,
      source: { name: 'Japanese Government (MEXT) Scholarship' },
      country: { id: 'japan', en: 'Japan' },
      notes: 'Keep 日本語 notes',
      targetDate: '2027-03-14',
    });
  } finally {
    await proxy.dispose();
    await rm(path, { recursive: true, force: true });
  }
}, 60_000);
