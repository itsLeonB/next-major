import { z } from 'zod';
import { assetName, httpsURL, sourceID } from './source';

const text = z.string().trim().min(1);
export const verification = z.strictObject({
  status: z.enum(['confirmed', 'unconfirmed', 'conflicting']),
  sourceUrls: z.array(httpsURL).min(1),
  // Unclassified evidence stays secondary; a related record cannot confirm this one.
  officialSourceUrls: z.array(httpsURL).default([]),
  conflicts: z.array(z.strictObject({
    field: text, previousValue: text.optional(),
    claims: z.array(z.strictObject({ sourceUrl: httpsURL, value: text })).min(2),
  })).min(1).optional(),
  lastCheckOutcome: z.enum(['unchanged', 'failed', 'verified', 'conflicting']).optional(),
  lastCheckedAt: z.iso.date().optional(),
  lastVerifiedAt: z.iso.date().optional(),
}).superRefine((value, context) => {
  const sources = new Set(value.sourceUrls.map(url => new URL(url).href));
  if (value.officialSourceUrls.some(url => !sources.has(new URL(url).href))) context.addIssue({ code: 'custom', message: 'Official evidence must also appear in sourceUrls' });
  if (value.status === 'confirmed' && !value.officialSourceUrls.length) context.addIssue({ code: 'custom', message: 'Confirmation requires official evidence for this record' });
  if (value.status === 'conflicting' && new Set(value.officialSourceUrls.map(url => new URL(url).href)).size < 2) context.addIssue({ code: 'custom', message: 'Conflicting evidence requires two distinct official source URLs' });
  if (value.conflicts && value.status !== 'conflicting') context.addIssue({ code: 'custom', message: 'Disputed facts require conflicting status' });
  for (const conflict of value.conflicts ?? []) {
    const urls = conflict.claims.map(claim => new URL(claim.sourceUrl).href);
    if (new Set(urls).size < 2 || urls.some(url => !sources.has(url))) context.addIssue({ code: 'custom', message: 'Conflict claims require two distinct cited sources' });
    if (new Set(conflict.claims.map(claim => claim.value)).size < 2) context.addIssue({ code: 'custom', message: 'Conflict claims must disagree' });
  }
  if (value.lastCheckOutcome && !value.lastCheckedAt) context.addIssue({ code: 'custom', message: 'A check outcome requires a check date' });
  if (value.lastCheckOutcome === 'verified' && (value.status !== 'confirmed' || value.lastVerifiedAt !== value.lastCheckedAt)) context.addIssue({ code: 'custom', message: 'Successful official verification requires confirmed status and matching dates' });
  if (value.lastCheckOutcome === 'conflicting' && value.status !== 'conflicting') context.addIssue({ code: 'custom', message: 'Conflicting check requires conflicting status' });
  if (value.lastVerifiedAt && (!value.lastCheckedAt || value.lastVerifiedAt > value.lastCheckedAt)) context.addIssue({ code: 'custom', message: 'Verification cannot be after the last check' });
});
export type Verification = z.infer<typeof verification>;
// Round existence needs its own official evidence, even when the record's facts conflict.
export const roundEvidence = z.strictObject({
  officialExistenceSources: z.array(httpsURL).min(1), verification,
});

const publishedDate = z.iso.date().or(z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/));
export const roundRecord = roundEvidence.extend({
  name: text,
  applicationWindow: z.strictObject({ opens: publishedDate.optional(), closes: publishedDate.optional() })
    .refine(({ opens, closes }) => !opens || !closes || opens <= closes || opens.startsWith(closes), 'Application window closes before it opens').optional(),
  studyIntake: publishedDate.optional(),
  routes: z.array(z.strictObject({
    id: sourceID, name: text, requirements: text.optional(), deadline: publishedDate.optional(), verification,
  })).refine(routes => new Set(routes.map(route => route.id)).size === routes.length, 'Duplicate Route ID').optional(),
  eligibility: text.optional(), funding: text.optional(), documents: z.array(text).optional(), selectionProcess: text.optional(),
});
export type ApplicationRound = z.infer<typeof roundRecord> & { id: string };

export const providerRecord = z.strictObject({
  name: text, website: httpsURL, country: sourceID.optional(), description: text.optional(), verification,
  logo: assetName.optional(),
  university: z.strictObject({
    city: text.optional(),
    rankings: z.array(z.strictObject({
      system: z.enum(['qs', 'the']), rank: text, rankNumber: z.number().int().positive(),
      year: z.number().int().min(1900).max(2200), source: httpsURL,
    })).refine(values => new Set(values.map(value => value.system)).size === values.length, 'Duplicate ranking system').optional(),
  }).optional(),
});
export const admissionRecord = z.strictObject({
  name: text, primaryProvider: sourceID, additionalProviders: z.array(sourceID).optional(),
  destinations: z.array(sourceID).min(1), destinationsComplete: z.boolean().default(false),
  eligibleNationalities: z.array(sourceID).optional(),
  description: text, website: httpsURL, verification,
  levels: z.array(z.enum(['S1', 'S2', 'S3'])).min(1),
  logo: assetName.optional(),
});
export const scholarshipRecord = admissionRecord.extend({
  funding: text,
  eligibleUniversities: z.array(sourceID).optional(),
  eligibleUniversitiesComplete: z.boolean().default(false),
  relatedAdmissions: z.array(sourceID).optional(),
  applicationMethod: z.enum(['separate-application', 'automatic-consideration', 'nomination', 'unknown']),
});
export type Provider = z.infer<typeof providerRecord> & { id: string };
export type Scholarship = z.infer<typeof scholarshipRecord> & { id: string; kind: 'scholarship' };
export type Admission = z.infer<typeof admissionRecord> & { id: string; kind: 'admission' };
export type CatalogSummary = {
  kind: 'admission' | 'scholarship' | 'university';
  destinations: string[];
  destinationsComplete: boolean;
  providerCountries: string[];
  eligibleNationalities?: string[];
  applicationMethod?: Scholarship['applicationMethod'];
};
export type CatalogEvidence = {
  kind: 'provider' | 'opportunity';
  rounds?: ApplicationRound[];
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
