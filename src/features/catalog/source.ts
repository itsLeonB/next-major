import { z } from 'zod';

export const httpsURL = z.url().refine(value => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}, 'Expected a public HTTPS URL');
export const sourceID = z.string().min(1).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const assetName = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*(?:\.(?:png|jpg|jpeg|webp|svg))?$/);
const degree = z.enum(['S1', 'S2', 'S3']);
const englishContent = z.looseObject({
  provider: z.string(), funding: z.string(), fundingTag: z.string(), summary: z.string().min(1),
  cardSummary: z.string().min(1), requirements: z.array(z.string().min(1)).min(1),
  studyType: z.string().optional(), note: z.string().optional(),
});
export const opportunitySource = z.looseObject({
  id: sourceID, name: z.string().min(1), provider: z.string(),
  type: z.enum(['scholarship', 'university']), country: sourceID,
  levels: z.array(degree), funding: z.string(), fundingTag: z.string(),
  summary: z.string().min(1), cardSummary: z.string().min(1), requirements: z.array(z.string().min(1)).min(1),
  url: httpsURL, logo: assetName, logoLabel: z.string(), logoDark: z.boolean().optional(),
  studyType: z.string(), note: z.string().optional(), en: englishContent,
  city: z.string().optional(), rankingAliases: z.array(z.string()).optional(),
  qsRank: z.string().optional(), qsRankNumber: z.number().int().positive().optional(),
  qsYear: z.number().int().optional(), qsSource: httpsURL.optional(),
  theRank: z.string().optional(), theRankNumber: z.number().int().positive().optional(),
  theYear: z.number().int().optional(), theSource: httpsURL.optional(),
  logoUrl: httpsURL.optional(), ror: httpsURL.optional(),
  sourceUrls: z.array(httpsURL).optional(), checkedAt: z.iso.date().optional(), verifiedAt: z.iso.date().optional(),
}).superRefine((record, context) => {
  if (record.type === 'scholarship' && !record.levels.length) context.addIssue({ code: 'custom', message: 'Scholarship requires a degree level' });
  if (record.type === 'university' && !record.qsRank && !record.theRank) context.addIssue({ code: 'custom', message: 'University requires a source ranking' });
  for (const key of ['qs', 'the'] as const) {
    if (record[`${key}Rank`] && (!record[`${key}Year`] || !record[`${key}Source`] || !record[`${key}RankNumber`])) context.addIssue({ code: 'custom', message: `Incomplete ${key} ranking` });
  }
});
export const countrySource = z.looseObject({ name: z.string().min(1), en: z.string().min(1), tagline: z.string().optional(), taglineEn: z.string().optional(), alt: z.string().optional(), altEn: z.string().optional() });
// Published cards need neither the legacy ranking nor the requirements list.
export const publishedPlanSource = z.object({
  id: sourceID, name: opportunitySource.shape.name, provider: z.string(), summary: z.string(),
  countryID: z.string(), country: z.string(), type: opportunitySource.shape.type,
  levels: opportunitySource.shape.levels, url: httpsURL,
});
export type PublishedPlanSource = z.infer<typeof publishedPlanSource>;
export type OpportunitySource = z.infer<typeof opportunitySource>;
export type CountrySource = z.infer<typeof countrySource>;
export const catalogInput = z.strictObject({});
export const catalogSearch = z.object({
  q: z.string().max(250).catch('').default(''), country: sourceID.or(z.literal('')).catch('').default(''),
  degree: degree.or(z.literal('')).catch('').default(''), type: z.enum(['all', 'scholarship', 'admission', 'university']).catch('all').default('all'),
  detail: sourceID.optional().catch(undefined),
  sort: z.enum(['recommended', 'name', 'qs', 'the']).catch('recommended').default('recommended'),
  page: z.coerce.number().int().min(1).max(100_000).catch(1).default(1),
});
export type CatalogSearch = z.infer<typeof catalogSearch>;
export const catalogReadInput = catalogInput.extend({ filters: catalogSearch });
export const detailInput = catalogInput.extend({ id: sourceID });
export const comparisonInput = catalogInput.extend({ ids: z.array(sourceID).min(2).max(3).refine(ids => new Set(ids).size === ids.length, 'Duplicate comparison ID') });
