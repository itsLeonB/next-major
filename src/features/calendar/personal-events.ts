import { z } from 'zod';
import { calendarDate } from './calendar-source';
import { sessionInput } from '../plans/preparation';
import { personalURL } from '../private-opportunities/private-opportunity';

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) =>
      value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim(),
    );
const oneLine = (max: number) =>
  text(max).transform((value) => value.replace(/[\r\n\t]+/g, ' ').trim());
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const eventFields = z
  .object({
    title: oneLine(180).pipe(z.string().min(1)),
    date: calendarDate,
    endDate: calendarDate.or(z.literal('')),
    allDay: z.boolean(),
    time: z.string().max(5),
    endTime: z.string().max(5),
    planId: z.uuid().nullable(),
    location: oneLine(200),
    notes: text(2000),
    url: personalURL,
  })
  .strict()
  .transform((fields) => ({
    ...fields,
    endDate: fields.endDate || fields.date,
    time: fields.allDay ? '' : fields.time,
    endTime: fields.allDay ? '' : fields.endTime || fields.time,
  }))
  .superRefine((fields, context) => {
    if (fields.endDate < fields.date)
      context.addIssue({ code: 'custom', path: ['endDate'], message: 'End before start' });
    if (!fields.allDay) {
      if (!time.safeParse(fields.time).success)
        context.addIssue({ code: 'custom', path: ['time'], message: 'Invalid local time' });
      if (
        !time.safeParse(fields.endTime).success ||
        (fields.date === fields.endDate && fields.endTime < fields.time)
      )
        context.addIssue({ code: 'custom', path: ['endTime'], message: 'Invalid end time' });
    }
  });
export type EventFields = z.output<typeof eventFields>;
const identity = sessionInput.extend({ eventId: z.uuid() }).strict();
const version = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER - 1);
export const createEventInput = identity.extend({ fields: eventFields }).strict();
export const editEventInput = createEventInput.extend({ version }).strict();
export const removeEventInput = identity.extend({ version }).strict();
