import { z } from 'zod';
import { calendarDate } from './calendar-source';
import { sessionInput } from '../plans/preparation';

const text = (max: number) => z.string().max(max).refine(value => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)).transform(value => value.trim());
const oneLine = (max: number) => text(max).transform(value => value.replace(/[\r\n\t]+/g, ' '));
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const url = z.string().max(2000).refine(value => {
  if (value === '') return true;
  if (/[\u0000-\u0020\u007f]/.test(value)) return false;
  try { const parsed = new URL(value); return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password; } catch { return false; }
});
export const eventFields = z.object({
  title: oneLine(180).pipe(z.string().min(1)), date: calendarDate,
  endDate: calendarDate.or(z.literal('')), allDay: z.boolean(), time: z.string(), endTime: z.string(),
  planId: z.uuid().nullable(), location: oneLine(200), notes: text(2000), url,
}).strict().transform(fields => ({ ...fields, endDate: fields.endDate || fields.date, time: fields.allDay ? '' : fields.time, endTime: fields.allDay ? '' : fields.endTime || fields.time })).superRefine((fields, context) => {
  if (fields.endDate < fields.date) context.addIssue({ code: 'custom', path: ['endDate'], message: 'End before start' });
  if (!fields.allDay) {
    if (!time.safeParse(fields.time).success) context.addIssue({ code: 'custom', path: ['time'], message: 'Invalid local time' });
    if (!time.safeParse(fields.endTime).success || (fields.date === fields.endDate && fields.endTime < fields.time)) context.addIssue({ code: 'custom', path: ['endTime'], message: 'Invalid end time' });
  }
});
export type EventFields = z.output<typeof eventFields>;
const identity = sessionInput.extend({ eventId: z.uuid() }).strict();
const version = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1);
export const createEventInput = identity.extend({ fields: eventFields }).strict();
export const editEventInput = createEventInput.extend({ version }).strict();
export const removeEventInput = identity.extend({ version }).strict();
