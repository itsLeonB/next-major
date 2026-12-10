import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { eq } from 'drizzle-orm';
import { opportunities } from '../../db/schema';
import { opportunitySource, countrySource, type Language } from './source';

export async function readOpportunity(language: Language) {
  const [row] = await drizzle(env.DB).select().from(opportunities).where(eq(opportunities.id, 'mext')).limit(1);
  if (!row) throw new Error('Catalog unavailable');
  const source = opportunitySource.parse(row.source);
  const country = countrySource.parse(row.countrySource);
  const text = language === 'en' ? source.en : source;
  return {
    id: source.id, name: source.name, provider: text.provider, type: source.type,
    country: language === 'en' ? country.en : country.name, levels: source.levels,
    funding: text.funding, fundingTag: text.fundingTag, summary: text.summary,
    cardSummary: text.cardSummary, requirements: text.requirements, studyType: text.studyType,
    note: text.note, url: source.url, logoLabel: source.logoLabel, logoPath: row.logoPath,
  };
}
