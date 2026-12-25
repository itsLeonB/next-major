import { z } from 'zod';
import { assetName, httpsURL, sourceID } from './source';

const text = z.string().trim().min(1);
export const verification = z.strictObject({
  status: z.enum(['confirmed', 'unconfirmed', 'conflicting']),
  sourceUrls: z.array(httpsURL).min(1),
  lastCheckedAt: z.iso.date().optional(),
  lastVerifiedAt: z.iso.date().optional(),
}).superRefine((value, context) => {
  if (value.status === 'conflicting' && new Set(value.sourceUrls.map(url => URL.parse(url)?.href)).size < 2) context.addIssue({ code: 'custom', message: 'Conflicting evidence requires two distinct source URLs' });
  if (value.lastVerifiedAt && (!value.lastCheckedAt || value.lastVerifiedAt > value.lastCheckedAt)) context.addIssue({ code: 'custom', message: 'Verification cannot be after the last check' });
});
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
