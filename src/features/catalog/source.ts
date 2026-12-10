import { z } from 'zod';

const translation = z.looseObject({ provider: z.string(), funding: z.string(), fundingTag: z.string(), summary: z.string(), cardSummary: z.string(), requirements: z.array(z.string()), studyType: z.string(), note: z.string() });
export const opportunitySource = z.looseObject({
  id: z.string().min(1), name: z.string().min(1), provider: z.string(),
  type: z.enum(['scholarship', 'university']), country: z.string().min(1),
  levels: z.array(z.enum(['S1', 'S2', 'S3'])), funding: z.string(), fundingTag: z.string(),
  summary: z.string(), cardSummary: z.string(), requirements: z.array(z.string()).min(1),
  url: z.url().refine(url => url.startsWith('https://')), logo: z.string(), logoLabel: z.string(),
  studyType: z.string(), note: z.string(), en: translation,
});
export const countrySource = z.looseObject({ name: z.string(), en: z.string() });
export type OpportunitySource = z.infer<typeof opportunitySource>;
export type CountrySource = z.infer<typeof countrySource>;
export const catalogInput = z.object({ language: z.enum(['id', 'en']) });
export type Language = z.infer<typeof catalogInput>['language'];
