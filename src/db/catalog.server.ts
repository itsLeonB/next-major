import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, inArray } from 'drizzle-orm';
import { opportunities, catalogDocuments } from './schema';
import { opportunitySource, countrySource, sourceID, type CatalogSearch } from '../features/catalog/source';
import { z } from 'zod';
import { staticCatalog } from '../features/catalog/static-catalog';
import { readStaticOpportunity } from '../features/catalog/static-catalog.server';
import { preferenceScore, type Profile } from '../features/goals/goals';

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
export type PublicOpportunity = ReturnType<typeof publicOpportunity> & { catalog?: import('../features/catalog/yaml-source').CatalogEvidence };

async function readLegacyCatalog() {
  const db = drizzle(env.DB);
  const [rows, documents] = await db.batch([
    db.select().from(opportunities).where(eq(opportunities.active, true)),
    db.select().from(catalogDocuments).where(inArray(catalogDocuments.id, ['countries', 'opportunityOrder'])),
  ]).catch(async (error: unknown) => {
    const tables = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('catalog_opportunities', 'catalog_documents')").all();
    if (tables.results.length) throw error;
    return [[], []] as const;
  });
  if (!rows.length && !documents.length) return;
  if (!rows.length) throw new Error('Catalog unavailable');
  const countries = z.record(z.string(), countrySource).parse(documents.find(d => d.id === 'countries')?.source);
  const order = z.array(sourceID).min(1).parse(documents.find(d => d.id === 'opportunityOrder')?.source);
  return { rows, countries, order };
}

export async function readCatalog(filters: CatalogSearch, profile?: Profile) {
  const legacy = await readLegacyCatalog();
  const order = legacy?.order ?? [];
  const countries = legacy?.countries ?? Object.fromEntries(staticCatalog.map(record => [record.countryID, { en: record.country, altEn: record.country }]));
  const byID = new Map(legacy?.rows.map(row => [row.id, row] as const));
  const published = new Map(staticCatalog.map(record => [record.id, record]));
  const all = order.flatMap(id => { const record = published.get(id); const row = byID.get(id); return record ? [record] : row ? [publicOpportunity(row)] : []; });
  all.push(...staticCatalog.filter(record => !order.includes(record.id)));
  const locale = 'en-GB';
  const query = filters.q.toLocaleLowerCase(locale).trim();
  const key = filters.sort === 'qs' ? 'qsRankNumber' : filters.sort === 'the' ? 'theRankNumber' : null;
  const matched = all.filter(p =>
    (!query || [p.name, p.provider, p.rankingAliases?.join(' ') || '', p.country, p.summary].join(' ').toLocaleLowerCase(locale).includes(query)) &&
    (!filters.country || p.countryID === filters.country) && (!filters.degree || p.levels.includes(filters.degree)) &&
    (filters.type === 'all' || p.type === filters.type)
  ).sort((a, b) => filters.sort === 'name' ? a.name.localeCompare(b.name, locale) : key ? (a[key] ?? Infinity) - (b[key] ?? Infinity) || a.name.localeCompare(b.name, locale) : profile ? preferenceScore(b, profile) - preferenceScore(a, profile) : 0);
  const pages = Math.max(1, Math.ceil(matched.length / 12));
  const page = Math.min(filters.page, pages);
  const activeCountries = Object.entries(countries).filter(([id]) => all.some(p => p.countryID === id)).map(([id, source]) => ({
    id, name: source.en, alt: (source.altEn || source.en),
    count: all.filter(p => p.countryID === id).length,
  }));
  return { items: matched.slice((page - 1) * 12, page * 12), total: matched.length, page, pages,
    countries: activeCountries, scholarships: all.filter(p => p.type === 'scholarship').length, universities: all.filter(p => p.type === 'university').length };
}
export async function readOpportunity(id: string): Promise<PublicOpportunity> {
  const published = await readStaticOpportunity(id);
  if (published) return published;
  const [row] = await drizzle(env.DB).select().from(opportunities).where(and(eq(opportunities.id, id), eq(opportunities.active, true))).limit(1);
  if (!row) throw new Error('Opportunity unavailable');
  return publicOpportunity(row);
}
export async function readComparison(ids: string[]) {
  return Promise.all(ids.map(id => readOpportunity(id)));
}
