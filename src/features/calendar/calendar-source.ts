import { z } from 'zod';
import { httpsURL, sourceID } from '../catalog/source';

export const calendarDate = z.iso
  .date()
  .refine(
    (value) => value >= '1900-01-01' && value <= '2200-12-31',
    'Date outside supported years',
  );
const bilingual = z.object({ id: z.string(), en: z.string() });
export const calendarSource = z
  .looseObject({
    id: sourceID,
    programId: sourceID,
    kind: z.enum(['official', 'reference']),
    title: bilingual,
    sourceUrl: httpsURL.or(z.literal('')),
    sourcePage: z.number().int().positive().optional(),
    sourceLabel: bilingual,
    checkedAt: calendarDate,
    note: bilingual,
    year: z.number().int().min(1900).max(2200),
    datePrecision: z.enum(['day', 'month']),
    start: calendarDate.optional(),
    end: calendarDate.optional(),
    months: z.array(z.number().int().min(1).max(12)).optional(),
  })
  .superRefine((event, context) => {
    if (event.kind === 'official') {
      if (
        !event.sourceUrl ||
        !event.start ||
        event.datePrecision !== 'day' ||
        (event.end && event.end < (event.start || '')) ||
        event.year !== Number(event.start?.slice(0, 4))
      ) {
        context.addIssue({
          code: 'custom',
          message: 'Official date requires its source, ordered day range and original start year',
        });
      }
    } else if (
      event.datePrecision !== 'month' ||
      !event.months?.length ||
      new Set(event.months).size !== event.months.length ||
      (!event.sourceUrl && !event.sourcePage)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Reference requires distinct months and its source URL or document page',
      });
    }
  });
export type CalendarSource = z.infer<typeof calendarSource>;
export const calendarSearch = z.object({
  q: z.string().max(200).catch('').default(''),
  country: sourceID.or(z.literal('')).catch('').default(''),
  kind: z.enum(['all', 'official', 'personal']).catch('all').default('all'),
  saved: z.boolean().catch(false).default(false),
  year: z.coerce.number().int().min(1900).max(2200).optional().catch(undefined),
  month: z.coerce.number().int().min(1).max(12).optional().catch(undefined),
  day: calendarDate.or(z.literal('')).catch('').default(''),
  opportunity: sourceID.or(z.literal('')).catch('').default(''),
});
export type CalendarSearch = z.infer<typeof calendarSearch>;
