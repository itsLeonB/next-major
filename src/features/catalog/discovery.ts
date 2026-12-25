import countrySource from '../../../assets/countries.json';
import { preferenceScore, type Profile } from '../goals/goals';
import type { CatalogSearch } from './source';
import { staticCatalog } from './static-catalog';

const staticCountries = countrySource;
function destinations(p: (typeof staticCatalog)[number]) {
  return p.catalogSummary?.kind !== 'university' && p.catalogSummary ? p.catalogSummary.destinations : [p.countryID];
}
function countryNames(ids: string[]) {
  return ids.map(id => (countrySource as Record<string, { en: string }>)[id]?.en ?? id).join(' ');
}

export function discover(filters: CatalogSearch, all = staticCatalog, countries: Record<string, { en: string; altEn?: string }> = staticCountries, profile?: Profile) {
  const locale = 'en-GB';
  const query = filters.q.toLocaleLowerCase(locale).trim();
  const key = filters.sort === 'qs' ? 'qsRankNumber' : filters.sort === 'the' ? 'theRankNumber' : null;
  const matched = all.filter(p =>
    (!query || [p.name, p.provider, p.rankingAliases?.join(' ') || '', p.country, p.summary, countryNames(destinations(p)), countryNames(p.catalogSummary?.eligibleNationalities ?? []), countryNames(p.catalogSummary?.providerCountries ?? [])].join(' ').toLocaleLowerCase(locale).includes(query)) &&
    (!filters.country || destinations(p).includes(filters.country)) && (!filters.degree || p.levels.includes(filters.degree)) &&
    (filters.type === 'all' || (p.catalogSummary?.kind ?? p.type) === filters.type)
  ).sort((a, b) => filters.sort === 'name' ? a.name.localeCompare(b.name, locale) : key ? (a[key] ?? Infinity) - (b[key] ?? Infinity) || a.name.localeCompare(b.name, locale) : profile ? preferenceScore(b, profile) - preferenceScore(a, profile) : 0);
  const pages = Math.max(1, Math.ceil(matched.length / 12));
  const page = Math.min(filters.page, pages);
  const activeCountries = Object.entries(countries).filter(([id]) => all.some(p => destinations(p).includes(id))).map(([id, source]) => ({
    id, name: source.en, alt: (source.altEn || source.en),
    count: all.filter(p => destinations(p).includes(id)).length,
  }));
  return { items: matched.slice((page - 1) * 12, page * 12), total: matched.length, page, pages,
    countries: activeCountries, scholarships: all.filter(p => p.type === 'scholarship').length, universities: all.filter(p => p.type === 'university' && p.catalogSummary?.kind !== 'admission').length };
}
