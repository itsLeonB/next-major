import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, asc, sql } from 'drizzle-orm';
import { personalEvents as events, plans } from './schema';
import { eventFields, type EventFields } from '../features/calendar/personal-events';

// Session handlers supply studentId; the composite FK also enforces linked Plan ownership.
export async function selectEvents(binding: D1Database, studentId: string, eventId?: string) {
  return drizzle(binding)
    .select({
      id: events.id,
      planId: events.planId,
      title: events.title,
      date: events.date,
      endDate: events.endDate,
      allDay: events.allDay,
      time: events.time,
      endTime: events.endTime,
      location: events.location,
      notes: events.notes,
      url: events.url,
      version: events.version,
    })
    .from(events)
    .where(
      and(
        eq(events.studentId, studentId),
        eventId === undefined ? undefined : eq(events.id, eventId),
      ),
    )
    .orderBy(asc(events.createdAt), asc(events.id));
}
async function ownsLink(binding: D1Database, studentId: string, planId: string | null) {
  return (
    planId === null ||
    (
      await drizzle(binding)
        .select({ id: plans.id })
        .from(plans)
        .where(and(eq(plans.studentId, studentId), eq(plans.id, planId)))
    ).length > 0
  );
}
export async function createEventRecord(
  binding: D1Database,
  studentId: string,
  eventId: string,
  input: EventFields,
) {
  const fields = eventFields.parse(input);
  if (!(await ownsLink(binding, studentId, fields.planId)))
    return { status: 'unavailable' as const };
  await drizzle(binding)
    .run(sql`INSERT INTO personal_events (id, student_id, plan_id, title, date, end_date, all_day, time, end_time, location, notes, url, created_at)
    SELECT ${eventId}, ${studentId}, ${fields.planId}, ${fields.title}, ${fields.date}, ${fields.endDate}, ${Number(fields.allDay)}, ${fields.time}, ${fields.endTime}, ${fields.location}, ${fields.notes}, ${fields.url}, ${new Date().toISOString()}
    WHERE (SELECT count(*) FROM personal_events WHERE student_id = ${studentId}) < 500
    ON CONFLICT(id) DO NOTHING`);
  const [event] = await selectEvents(binding, studentId, eventId);
  if (!event) return { status: 'unavailable' as const };
  if ((Object.keys(fields) as (keyof EventFields)[]).some((key) => fields[key] !== event[key]))
    return { status: 'conflict' as const };
  return { status: 'saved' as const, event };
}
export async function editEventRecord(
  binding: D1Database,
  studentId: string,
  eventId: string,
  input: EventFields,
  version: number,
) {
  const fields = eventFields.parse(input);
  if (!(await ownsLink(binding, studentId, fields.planId)))
    return { status: 'unavailable' as const };
  const result = await drizzle(binding)
    .update(events)
    .set({ ...fields, version: sql`${events.version} + 1` })
    .where(
      and(eq(events.studentId, studentId), eq(events.id, eventId), eq(events.version, version)),
    )
    .returning({ id: events.id });
  const [event] = await selectEvents(binding, studentId, eventId);
  return !event
    ? { status: 'unavailable' as const }
    : !result.length
      ? { status: 'conflict' as const }
      : { status: 'saved' as const, event };
}
export async function deleteEventRecord(
  binding: D1Database,
  studentId: string,
  eventId: string,
  version: number,
) {
  const db = drizzle(binding),
    owner = and(eq(events.studentId, studentId), eq(events.id, eventId));
  const result = await db
    .delete(events)
    .where(and(owner, eq(events.version, version)))
    .returning({ id: events.id });
  if (result.length) return { status: 'saved' as const };
  return {
    status: (await db.select({ id: events.id }).from(events).where(owner)).length
      ? ('conflict' as const)
      : ('unavailable' as const),
  };
}
