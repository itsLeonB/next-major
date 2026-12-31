/// <reference lib="esnext.temporal" />
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { isCountry } from './eligibility';
import { subjects } from './study';
import { consistentFunding, fundingAssessment } from './funding-assessment';
import { assetName, httpsURL, sourceID } from './source';
import type { PublishedTeachingLanguage } from './teaching-language';

const text = z.string().trim().min(1);
const precision = z.iso.date().or(z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/));
const dateInput = precision.or(
  z.strictObject({
    date: precision,
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
      .optional(),
    timeZone: text.regex(/^(?:[A-Za-z][\w+./-]*|[+-]\d{2}(?::?\d{2})?)$/).optional(),
  }),
);
export type PublishedDate = z.infer<typeof dateInput>;

// Build only: bound every possible instant. These limits are not published cutoffs.
function bounds(value: PublishedDate, local = false) {
  const { date, time, timeZone } = typeof value === 'string' ? { date: value } : value;
  const first = Temporal.PlainDate.from(
    date + (date.length === 4 ? '-01-01' : date.length === 7 ? '-01' : ''),
  );
  const after = first.add(
    date.length === 4 ? { years: 1 } : date.length === 7 ? { months: 1 } : { days: 1 },
  );
  const instant = (day: Temporal.PlainDate, zone: string) =>
    (time
      ? day.toPlainDateTime(time).toZonedDateTime(zone, { disambiguation: 'reject' })
      : day.toZonedDateTime(zone)
    ).epochMilliseconds;
  // Without a zone, wait until every civil time zone agrees.
  const zone = timeZone ?? (local ? 'UTC' : undefined);
  return {
    earliest: instant(first, zone ?? '+14:00'),
    latest: time
      ? instant(after.subtract({ days: 1 }), zone ?? '-12:00')
      : instant(after, zone ?? '-12:00'),
  };
}
const publishedDate = dateInput.refine((value) => {
  try {
    bounds(value);
    return true;
  } catch {
    return false;
  }
}, 'Invalid local time or time zone');
function ordered(start?: PublishedDate, end?: PublishedDate) {
  if (!start || !end) return true;
  const local = !(
    (typeof start === 'object' && start.timeZone) ||
    (typeof end === 'object' && end.timeZone)
  );
  const first = bounds(start, local).earliest,
    last = bounds(end, local).latest;
  return typeof end === 'object' && end.time ? first <= last : first < last;
}
const period = z
  .strictObject({ start: publishedDate.optional(), end: publishedDate.optional() })
  .refine(({ start, end }) => ordered(start, end), 'Period ends before it starts');
// A Milestone name identifies it within its Round or Route; date corrections keep that identity.
const milestones = z
  .array(
    z
      .strictObject({ name: text, period })
      .or(z.strictObject({ name: text, date: publishedDate.optional() })),
  )
  .refine(
    (items) => new Set(items.map((item) => item.name)).size === items.length,
    'Duplicate Milestone name within a Round or Route',
  );
const schedule = { rolling: z.boolean().optional(), milestones: milestones.optional() };
const applicationWindow = z
  .strictObject({ opens: publishedDate.optional(), closes: publishedDate.optional() })
  .refine(
    ({ opens, closes }) => ordered(opens, closes),
    'Application window closes before it opens',
  );
const university = z.strictObject({
  city: text.optional(),
  rankings: z
    .array(
      z.strictObject({
        system: z.enum(['qs', 'the']),
        rank: text,
        rankNumber: z.number().int().positive(),
        year: z.number().int().min(1900).max(2200),
        source: httpsURL,
      }),
    )
    .refine(
      (values) => new Set(values.map((value) => value.system)).size === values.length,
      'Duplicate ranking system',
    )
    .optional(),
});
const fact = z.union([
  text,
  z.boolean(),
  z.array(text),
  publishedDate,
  applicationWindow,
  milestones,
  university,
]);
export type Fact = z.infer<typeof fact>;

export const verification = z
  .strictObject({
    status: z.enum(['confirmed', 'unconfirmed', 'conflicting']),
    sourceUrls: z.array(httpsURL).min(1),
    // Unclassified evidence stays secondary; a related record cannot confirm this one.
    officialSourceUrls: z.array(httpsURL).default([]),
    conflicts: z
      .array(
        z.strictObject({
          field: text.regex(/^(?:[a-zA-Z][a-zA-Z0-9]*|applicationWindow\.(opens|closes))$/),
          previousValue: fact.optional(),
          claims: z.array(z.strictObject({ sourceUrl: httpsURL, value: fact })).min(2),
        }),
      )
      .min(1)
      .optional(),
    lastCheckOutcome: z.enum(['unchanged', 'failed', 'verified', 'conflicting']).optional(),
    lastCheckedAt: z.iso.date().optional(),
    lastVerifiedAt: z.iso.date().optional(),
  })
  .superRefine((value, context) => {
    const sources = new Set(value.sourceUrls.map((url) => new URL(url).href));
    if (value.officialSourceUrls.some((url) => !sources.has(new URL(url).href)))
      context.addIssue({
        code: 'custom',
        message: 'Official evidence must also appear in sourceUrls',
      });
    if (value.status === 'confirmed' && !value.officialSourceUrls.length)
      context.addIssue({
        code: 'custom',
        message: 'Confirmation requires official evidence for this record',
      });
    const official = new Set(value.officialSourceUrls.map((url) => new URL(url).href));
    if (value.status === 'conflicting' && official.size < 2)
      context.addIssue({
        code: 'custom',
        message: 'Conflicting evidence requires two distinct official source URLs',
      });
    if (value.conflicts && value.status !== 'conflicting')
      context.addIssue({ code: 'custom', message: 'Disputed facts require conflicting status' });
    for (const conflict of value.conflicts ?? []) {
      const urls = conflict.claims.map((claim) => new URL(claim.sourceUrl).href);
      if (new Set(urls).size < 2 || urls.some((url) => !official.has(url)))
        context.addIssue({
          code: 'custom',
          message: 'Conflict claims require two distinct official sources',
        });
    }
    if (value.lastCheckOutcome && !value.lastCheckedAt)
      context.addIssue({ code: 'custom', message: 'A check outcome requires a check date' });
    if (
      value.lastCheckOutcome === 'verified' &&
      (value.status !== 'confirmed' || value.lastVerifiedAt !== value.lastCheckedAt)
    )
      context.addIssue({
        code: 'custom',
        message: 'Successful official verification requires confirmed status and matching dates',
      });
    if (value.lastCheckOutcome === 'conflicting' && value.status !== 'conflicting')
      context.addIssue({
        code: 'custom',
        message: 'Conflicting check requires conflicting status',
      });
    if (
      value.lastVerifiedAt &&
      (!value.lastCheckedAt || value.lastVerifiedAt > value.lastCheckedAt)
    )
      context.addIssue({ code: 'custom', message: 'Verification cannot be after the last check' });
  });
export type Verification = z.infer<typeof verification>;
// Compare validated facts only; normalize date wrappers and zero seconds without changing published values.
function comparable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(comparable);
  if (!value || typeof value !== 'object') return value;
  if (
    'date' in value &&
    'time' in value &&
    typeof value.time === 'string' &&
    value.time.length === 5
  )
    return { ...value, time: value.time + ':00' };
  const entries = Object.entries(value);
  if (entries.length === 1 && entries[0]![0] === 'date') return entries[0]![1];
  return Object.fromEntries(entries.map(([key, item]) => [key, comparable(item)]));
}
function validConflicts(shape: Record<string, z.ZodType>) {
  return (record: {
    verification: Verification;
    applicationWindow?: { opens?: PublishedDate; closes?: PublishedDate };
    [key: string]: unknown;
  }) =>
    record.verification.conflicts?.every(({ field, previousValue, claims }) => {
      const key = field.charAt(0).toLowerCase() + field.slice(1);
      const nested = key === 'applicationWindow.opens' || key === 'applicationWindow.closes';
      if (!Object.hasOwn(shape, nested ? 'applicationWindow' : key)) return false;
      const schema = nested ? publishedDate : shape[key]!;
      if (!claims.every((claim) => schema.safeParse(claim.value).success)) return false;
      const first = comparable(claims[0]!.value);
      if (claims.every((claim) => isDeepStrictEqual(comparable(claim.value), first))) return false;
      if (previousValue === undefined) return true;
      const current =
        key === 'applicationWindow.opens'
          ? record.applicationWindow?.opens
          : key === 'applicationWindow.closes'
            ? record.applicationWindow?.closes
            : Object.hasOwn(record, key)
              ? record[key]
              : undefined;
      return (
        schema.safeParse(previousValue).success &&
        isDeepStrictEqual(comparable(current), comparable(previousValue))
      );
    }) ?? true;
}
const conflictError = 'Claims must disagree on a valid field and retain its previous value';

// Round existence needs its own official evidence, even when the record's facts conflict.
const roundEvidence = z.strictObject({
  officialExistenceSources: z.array(httpsURL).min(1),
  verification,
});

function applicationBounds(opens?: PublishedDate, closes?: PublishedDate) {
  return { opens: opens && bounds(opens), closes: closes && bounds(closes) };
}
const routeFields = z
  .strictObject({
    ...schedule,
    id: sourceID,
    name: text,
    requirements: text.optional(),
    verification,
    opens: publishedDate.optional(),
    deadline: publishedDate.optional(),
  })
  .refine(({ opens, deadline }) => ordered(opens, deadline), 'Route deadline precedes opening');
const route = routeFields
  .refine(validConflicts(routeFields.shape), conflictError)
  .transform((route) => ({
    ...route,
    applicationBounds: applicationBounds(route.opens, route.deadline),
  }));
const roundFields = roundEvidence.extend({
  ...schedule,
  name: text,
  applicationWindow: applicationWindow.optional(),
  studyIntake: publishedDate.optional(),
  routes: z
    .array(route)
    .refine(
      (routes) => new Set(routes.map((route) => route.id)).size === routes.length,
      'Duplicate Route ID',
    )
    .optional(),
  eligibility: text.optional(),
  funding: text.optional(),
  documents: z.array(text).optional(),
  selectionProcess: text.optional(),
});
export const roundRecord = roundFields
  .refine(validConflicts(roundFields.shape), conflictError)
  .transform((round) => ({
    ...round,
    applicationBounds: applicationBounds(
      round.applicationWindow?.opens,
      round.applicationWindow?.closes,
    ),
  }));
export type ApplicationRound = z.infer<typeof roundRecord> & { id: string };

const teachingLanguages = {
  teachingLanguage: text.optional(),
  teachingLanguages: z.array(text).min(1).optional(),
};
const providerFields = z.strictObject({
  ...teachingLanguages,
  name: text,
  website: httpsURL,
  country: sourceID.optional(),
  description: text.optional(),
  verification,
  logo: assetName.optional(),
  university: university.optional(),
});
export const providerRecord = providerFields.refine(
  validConflicts(providerFields.shape),
  conflictError,
);
const level = z.enum(['S1', 'S2', 'S3']);
const programFields = z.strictObject({
  name: text,
  universities: z.array(sourceID).min(1),
  level,
  subjects: z.array(text).min(1),
  ...teachingLanguages,
  teachingLanguageAssumption: text.optional(),
  studyLocations: z.array(sourceID).min(1),
  verification,
});
export const programRecord = programFields.refine(
  validConflicts(programFields.shape),
  conflictError,
);
export type DegreeProgram = z.infer<typeof programRecord> & { id: string };
export type PublishedProgram = Omit<DegreeProgram, 'universities'> & {
  universities: { id: string; name: string }[];
  admissions: { id: string; name: string }[];
  scholarships: { id: string; name: string }[];
  language: PublishedTeachingLanguage;
};
const admission = z.strictObject({
  ...teachingLanguages,
  degreePrograms: z.array(sourceID).optional(),
  name: text,
  primaryProvider: sourceID,
  additionalProviders: z.array(sourceID).optional(),
  destinations: z.array(sourceID).min(1),
  destinationsComplete: z.boolean().default(false),
  eligibleNationalities: z.array(sourceID).optional(),
  description: text,
  website: httpsURL,
  verification,
  levels: z.array(level).min(1),
  logo: assetName.optional(),
});
export const admissionRecord = admission.refine(validConflicts(admission.shape), conflictError);
const sources = z
  .array(z.strictObject({ url: httpsURL, checkedAt: z.iso.date(), excerpt: text.optional() }))
  .min(1);
const support = { assumption: text, gap: text, sources };
const confirmed = z.strictObject({
  confidence: z.literal('confirmed'),
  result: z.enum(['pass', 'fail']),
  sources,
});
const assumed = z.strictObject({
  confidence: z.literal('assumed'),
  result: z.literal('pass'),
  ...support,
});
const unknown = z.strictObject({
  confidence: z.literal('unknown'),
  gap: text,
  sources: sources.optional(),
});
const conflicting = z.strictObject({
  confidence: z.literal('conflicting'),
  gap: text.optional(),
  sources: sources.refine(
    (items) => new Set(items.map((item) => new URL(item.url).href)).size >= 2,
    'Conflict needs two sources',
  ),
});
const finding = z.discriminatedUnion('confidence', [confirmed, assumed, unknown, conflicting]);
export const publishedTeachingLanguage = z.strictObject({
  locations: z.array(
    z.strictObject({
      country: z.string(),
      languages: z.array(text),
      provenance: z.enum(['own', 'program', 'country']),
      sourceUrls: z.array(httpsURL),
    }),
  ),
  historicalLanguages: z.array(text),
  blocked: z.boolean(),
  requiresLikely: z.boolean(),
  confidence: z.enum(['confirmed', 'assumed', 'unverified']),
  evidence: z.array(
    z.strictObject({
      scope: z.enum(['own', 'shared', 'program']),
      ...teachingLanguages,
      teachingLanguageAssumption: text.optional(),
      verification: verification.optional(),
      finding: finding.optional(),
    }),
  ),
}) satisfies z.ZodType<PublishedTeachingLanguage>;
const noDeparture = z.union([
  confirmed.extend({ terms: z.literal('explicit'), result: z.literal('pass') }),
  confirmed.extend({ terms: z.enum(['mandatory', 'deferred']), result: z.literal('fail') }),
  assumed.extend({ terms: z.literal('checked-silence') }),
  unknown,
  conflicting,
]);
function ruleFinding<T extends z.ZodRawShape>(rule: T) {
  const [confirmed, assumed, unknown, conflicting] = finding.options;
  return z.discriminatedUnion('confidence', [
    confirmed.extend(rule),
    assumed.extend(rule),
    unknown,
    conflicting,
  ]);
}
const country = sourceID.refine(isCountry, 'Unknown country');
const step = z.strictObject({
  name: text,
  presence: z.literal('remote').or(z.array(country).min(1)),
});
const findings = z
  .strictObject({
    studyMode: finding,
    degreeProgramId: finding,
    degreeLevel: finding,
    destinationCountry: finding,
    subject: finding,
    teachingLanguage: finding,
    nationality: ruleFinding({ countries: z.array(country) }),
    attendance: ruleFinding({ steps: z.array(step).min(1) }),
    residence: z.discriminatedUnion('confidence', [
      confirmed.extend({ rule: text }),
      assumed.extend({ rule: text }),
      unknown.extend({ rule: text.optional() }),
      conflicting.extend({ rule: text.optional() }),
    ]),
    noPriorTies: ruleFinding({ rule: text }),
    noDeparture,
    fullFunding: ruleFinding({ assessment: fundingAssessment }).refine(
      consistentFunding,
      'Full Funding finding contradicts the budget',
    ),
  })
  .partial();
const studyOption = z.strictObject({
  id: sourceID,
  degreeProgramId: sourceID.optional(),
  degreeLevel: level,
  destinationCountry: sourceID,
  studyMode: z.enum(['coursework', 'research']).optional(),
  sourceUrl: httpsURL.optional(),
  subject: z.enum(subjects).optional(),
  ...teachingLanguages,
  teachingLanguageAssumption: text.optional(),
  roundId: sourceID.optional(),
  routeId: sourceID.optional(),
  findings: findings.optional(),
  pastTerms: z
    .strictObject({ year: z.number().int().min(1900).max(new Date().getUTCFullYear()), ...support })
    .optional(),
});
export type StudyOption = z.infer<typeof studyOption>;
const scholarship = admission.extend({
  discontinued: z.boolean().optional(),
  sharedFindings: findings.optional(),
  studyOptions: z.array(studyOption).min(1).optional(),
  funding: text,
  eligibleFields: z.array(text).min(1).optional(),
  eligibleUniversities: z.array(sourceID).optional(),
  eligibleUniversitiesComplete: z.boolean().default(false),
  relatedAdmissions: z.array(sourceID).optional(),
  applicationMethod: z.enum([
    'separate-application',
    'automatic-consideration',
    'nomination',
    'unknown',
  ]),
});
export const scholarshipRecord = scholarship
  .refine(validConflicts(scholarship.shape), conflictError)
  .refine(
    (record) =>
      record.studyOptions?.every((option) =>
        (['residence', 'fullFunding'] as const).every((key) => {
          const shared = record.sharedFindings?.[key],
            local = option.findings?.[key];
          if (local?.confidence !== 'assumed' || !shared) return true;
          if (
            shared.confidence === 'conflicting' ||
            ('result' in shared && shared.result === 'fail')
          )
            return false;
          if (key !== 'fullFunding' || !('assessment' in shared) || !('assessment' in local))
            return true;
          // A broad label must retain, not erase, an existing numeric assessment.
          const budget =
            shared.assessment.basis === 'qualitative'
              ? shared.assessment.knownBudget
              : shared.assessment;
          return (
            !budget ||
            local.assessment.basis !== 'qualitative' ||
            (isDeepStrictEqual(
              { ...budget, basis: 'numeric' },
              { ...local.assessment.knownBudget, basis: 'numeric' },
            ) &&
              shared.sources.every((source) =>
                local.sources.some(
                  (candidate) =>
                    candidate.url === source.url &&
                    candidate.checkedAt === source.checkedAt &&
                    (!source.excerpt || candidate.excerpt === source.excerpt),
                ),
              ))
          );
        }),
      ) ?? true,
    'An assumption cannot replace a known failure, conflict or numeric funding evidence',
  );
export type Provider = z.infer<typeof providerRecord> & { id: string };
export type Scholarship = z.infer<typeof scholarshipRecord> & { id: string; kind: 'scholarship' };
export type Admission = z.infer<typeof admissionRecord> & { id: string; kind: 'admission' };
export type OptionSummary = StudyOption & {
  language: PublishedTeachingLanguage;
  degreeProgramName?: string;
  pastYear?: number;
  requiredPresence?: ('remote' | string[])[];
  confidence: Partial<Record<keyof NonNullable<StudyOption['findings']>, 'confirmed' | 'assumed'>>;
};
export type CatalogSummary = {
  language: PublishedTeachingLanguage;
  discontinued?: boolean;
  studyOptions?: OptionSummary[];
  verificationStatus?: Verification['status'];
  hasRounds?: boolean;
  kind: 'admission' | 'scholarship' | 'university';
  destinations: string[];
  destinationsComplete: boolean;
  providerCountries: string[];
  eligibleNationalities?: string[];
  applicationMethod?: Scholarship['applicationMethod'];
};
export type CatalogEvidence = {
  sharedFindings?: Scholarship['sharedFindings'];
  studyOptions?: StudyOption[];
  kind: 'provider' | 'opportunity';
  rounds?: ApplicationRound[];
  degreePrograms?: string[];
  eligibleFields?: string[];
  verification: z.infer<typeof verification>;
  providers: (Provider & { logoPath?: string; countryName?: string })[];
  eligibleUniversities?: { id: string; name: string }[];
  eligibleUniversitiesComplete?: boolean;
  relatedAdmissions?: { id: string; name: string }[];
  admissions?: { id: string; name: string }[];
  destinations: string[];
  eligibleNationalities?: string[];
  applicationMethod?: Scholarship['applicationMethod'];
};
