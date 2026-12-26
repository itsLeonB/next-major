import '@tanstack/react-start/server-only';
import type { opportunities } from './schema';
import { opportunitySource, countrySource } from '../features/catalog/source';

type Row = typeof opportunities.$inferSelect;
export function publicOpportunity(row: Row) {
  const source = opportunitySource.parse(row.source);
  const country = countrySource.parse(row.countrySource);
  const text = source.en;
  return {
    id: source.id, name: source.name, provider: text.provider, type: source.type,
    countryID: source.country, country: country.en,
    levels: source.levels, funding: text.funding, fundingTag: text.fundingTag, summary: text.summary,
    cardSummary: text.cardSummary, requirements: text.requirements, studyType: text.studyType,
    note: text.note, url: source.url, logoLabel: source.logoLabel, logoPath: row.logoPath, logoDark: source.logoDark,
    city: source.city, rankingAliases: source.rankingAliases,
    qsRank: source.qsRank, qsRankNumber: source.qsRankNumber, qsYear: source.qsYear, qsSource: source.qsSource,
    theRank: source.theRank, theRankNumber: source.theRankNumber, theYear: source.theYear, theSource: source.theSource,
    verifiedAt: source.verifiedAt,
  };
}
export type PublicOpportunity = ReturnType<typeof publicOpportunity> & {
  catalog?: import('../features/catalog/yaml-source').CatalogEvidence;
  catalogSummary?: import('../features/catalog/yaml-source').CatalogSummary;
};
