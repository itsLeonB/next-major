import { z } from 'zod';
import { isCountry } from './eligibility';

export const httpsURL = z.url().refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}, 'Expected a public HTTPS URL');
export const sourceID = z
  .string()
  .min(1)
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const assetName = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*(?:\.(?:png|jpg|jpeg|webp|svg))?$/);
const degree = z.enum(['S1', 'S2', 'S3']);
const englishContent = z.looseObject({
  provider: z.string(),
  funding: z.string(),
  fundingTag: z.string(),
  summary: z.string().min(1),
  cardSummary: z.string().min(1),
  requirements: z.array(z.string().min(1)).min(1),
  studyType: z.string().optional(),
  note: z.string().optional(),
});
export const opportunitySource = z
  .looseObject({
    id: sourceID,
    name: z.string().min(1),
    provider: z.string(),
    type: z.enum(['scholarship', 'university']),
    country: sourceID,
    levels: z.array(degree),
    funding: z.string(),
    fundingTag: z.string(),
    summary: z.string().min(1),
    cardSummary: z.string().min(1),
    requirements: z.array(z.string().min(1)).min(1),
    url: httpsURL,
    logo: assetName,
    logoLabel: z.string(),
    logoDark: z.boolean().optional(),
    studyType: z.string(),
    note: z.string().optional(),
    en: englishContent,
    city: z.string().optional(),
    rankingAliases: z.array(z.string()).optional(),
    qsRank: z.string().optional(),
    qsRankNumber: z.number().int().positive().optional(),
    qsYear: z.number().int().optional(),
    qsSource: httpsURL.optional(),
    theRank: z.string().optional(),
    theRankNumber: z.number().int().positive().optional(),
    theYear: z.number().int().optional(),
    theSource: httpsURL.optional(),
    logoUrl: httpsURL.optional(),
    ror: httpsURL.optional(),
    sourceUrls: z.array(httpsURL).optional(),
    checkedAt: z.iso.date().optional(),
    verifiedAt: z.iso.date().optional(),
  })
  .superRefine((record, context) => {
    if (record.type === 'scholarship' && !record.levels.length)
      context.addIssue({ code: 'custom', message: 'Scholarship requires a degree level' });
    if (record.type === 'university' && !record.qsRank && !record.theRank)
      context.addIssue({ code: 'custom', message: 'University requires a source ranking' });
    for (const key of ['qs', 'the'] as const) {
      if (
        record[`${key}Rank`] &&
        (!record[`${key}Year`] || !record[`${key}Source`] || !record[`${key}RankNumber`])
      )
        context.addIssue({ code: 'custom', message: `Incomplete ${key} ranking` });
    }
  });
export type OpportunitySource = z.infer<typeof opportunitySource>;
export type PublicOpportunity = {
  id: string;
  name: string;
  provider: string;
  type: 'university' | 'scholarship';
  countryID: string;
  country: string;
  levels: ('S1' | 'S2' | 'S3')[];
  funding: string;
  fundingTag: string;
  summary: string;
  cardSummary: string;
  requirements: string[];
  studyType?: string;
  note?: string;
  url: string;
  logoLabel: string;
  logoPath: string;
  logoDark?: boolean;
  city?: string;
  rankingAliases?: string[];
  verifiedAt?: string;
  qsRank?: string;
  qsRankNumber?: number;
  qsYear?: number;
  qsSource?: string;
  theRank?: string;
  theRankNumber?: number;
  theYear?: number;
  theSource?: string;
  catalog?: import('./yaml-source').CatalogEvidence;
  catalogSummary?: import('./yaml-source').CatalogSummary;
};
export const catalogInput = z.strictObject({});
const filterValues = (value: unknown) =>
  typeof value === 'string' ? (value ? [value] : []) : value;
const textChoices = z.preprocess(
  filterValues,
  z
    .array(z.string().min(1).max(100))
    .transform((values) => [...new Set(values)])
    .catch([])
    .default([]),
);
export const studySearch = z.object({
  applyFrom: z.preprocess(
    (value) => (typeof value === 'string' ? [value] : value),
    z
      .array(sourceID.refine(isCountry))
      .transform((values) => [...new Set(values)])
      .catch(['indonesia'])
      .default(['indonesia']),
  ),
  noPriorTies: z.boolean().catch(false).default(false),
  noDeparture: z.boolean().catch(false).default(false),
  fullFunding: z.boolean().catch(false).default(false),
  moreCountries: z.array(sourceID).max(260).catch([]).default([]),
  studyMode: z.enum(['coursework', 'research', '']).catch('').default(''),
  subject: textChoices,
  teachingLanguage: textChoices,
  degreeProgramId: sourceID.or(z.literal('')).catch('').default(''),
});
export const catalogSearch = studySearch.extend({
  q: z.string().max(250).catch('').default(''),
  country: sourceID.or(z.literal('')).catch('').default(''),
  degree: degree.or(z.literal('')).catch('').default(''),
  type: z.enum(['all', 'scholarship', 'admission', 'university']).catch('all').default('all'),
  likely: z.boolean().catch(false).default(false),
  detail: sourceID.optional().catch(undefined),
  sort: z.enum(['recommended', 'name', 'qs', 'the']).catch('recommended').default('recommended'),
  page: z.coerce.number().int().min(1).max(100_000).catch(1).default(1),
});
export type CatalogSearch = z.infer<typeof catalogSearch>;
export const detailInput = catalogInput.extend({ id: sourceID });
export const comparisonInput = catalogInput.extend({
  ids: z
    .array(sourceID)
    .min(2)
    .max(3)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate comparison ID'),
});
