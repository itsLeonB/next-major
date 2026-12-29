import { z } from 'zod';
import { calendarDate } from '../calendar/calendar-source';
import countries from '../../../assets/countries.json';
import { sessionInput } from '../plans/preparation';

export const PRIVATE_LIMIT = 200;
export const countryChoices = Object.entries(countries).map(([id, country]) => ({
  id,
  name: country.name,
  en: country.en,
}));
const clean = (value: string) =>
  value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
const line = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) =>
      clean(value)
        .replace(/[\r\n\t]+/g, ' ')
        .trim(),
    );
export const personalURL = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    if (!value) return true;
    if (/[\u0000-\u0020\u007f]/.test(value) || !/^https?:\/\//i.test(value) || !URL.canParse(value))
      return false;
    const url = new URL(value);
    return Boolean(url.hostname && !url.username && !url.password);
  }, 'Use an HTTP or HTTPS link without spaces or credentials')
  .transform((value) => (value ? new URL(value).href : ''));
export const privateDetails = z.strictObject({
  name: line(180).refine(Boolean, 'Enter a name'),
  type: z.enum(['scholarship', 'university']),
  provider: line(200),
  country: z.string().refine((value) => Object.hasOwn(countries, value), 'Choose a destination'),
  levels: z
    .array(z.enum(['S1', 'S2', 'S3']))
    .max(3)
    .transform((levels) => [...new Set(levels)]),
  url: personalURL,
  summary: z.string().max(2000).transform(clean),
});
export const privateId = z
  .string()
  .regex(/^manual-[a-z0-9-]+$/)
  .max(140);
export const personalDate = z
  .string()
  .refine(
    (value) => value === '' || calendarDate.safeParse(value).success,
    'Choose a valid date from 1900 to 2200',
  );
export const createPrivateInput = sessionInput
  .extend({
    opportunityId: privateId,
    details: privateDetails,
    notes: z.string().max(5000),
    targetDate: personalDate,
  })
  .strict();
export const editPrivateInput = createPrivateInput
  .extend({
    planId: z.uuid(),
    version: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER - 1),
    notesVersion: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER - 1),
    expectedTargetDate: personalDate,
  })
  .strict();
export type PrivateDetails = z.infer<typeof privateDetails>;
export function privateSource(id: string, details: PrivateDetails) {
  return {
    ...details,
    id,
    provider: details.provider || details.name,
    levels: details.levels.length ? details.levels : (['S1', 'S2', 'S3'] as ('S1' | 'S2' | 'S3')[]),
    custom: true as const,
    en: { provider: details.provider || details.name, summary: details.summary },
  };
}
export type PrivateSource = ReturnType<typeof privateSource>;
export const storedPrivateSource = privateDetails.extend({
  id: privateId,
  custom: z.literal(true),
  en: z.strictObject({ provider: z.string(), summary: z.string() }),
});
