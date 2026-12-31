import countrySource from '../../../assets/countries.json';
import { preferenceScore, type Profile } from '../goals/goals';
import type { CatalogSearch } from './source';
import { countryNames } from './country-names';
import { studyMatch, type StudyMatch } from './study-match';
import { staticCatalog } from './static-catalog';
import { matchesDestination, matchesTeachingLanguage, subjects } from './study';

const options = staticCatalog.flatMap((p) => p.catalogSummary?.studyOptions ?? []);
export const studyFilters = {
  studyMode: {
    label: 'Master’s study',
    values: new Map([
      ['coursework', 'Coursework'],
      ['research', 'Research'],
    ]),
  },
  subject: { label: 'Subject or group', values: new Map(subjects.map((s) => [s, s])) },
  teachingLanguage: {
    label: 'Teaching language',
    values: new Map(
      [
        ...options.flatMap(
          (o) =>
            o.teachingLanguageLocation?.languages ??
            o.teachingLanguages ??
            o.teachingLanguage ??
            [],
        ),
        ...staticCatalog.flatMap(
          (p) =>
            p.catalogSummary?.teachingLanguageLocations?.flatMap(
              (location) => location.languages,
            ) ?? [],
        ),
      ]
        .sort()
        .map((s) => [s, s]),
    ),
  },
  degreeProgramId: {
    label: 'Degree program',
    values: new Map(
      options.flatMap((o) =>
        o.degreeProgramId && o.degreeProgramName
          ? [[o.degreeProgramId, o.degreeProgramName] as const]
          : [],
      ),
    ),
  },
};

const countries: Record<string, { en: string; altEn?: string }> = countrySource;
function destinations(p: (typeof staticCatalog)[number]) {
  return p.catalogSummary?.kind !== 'university' && p.catalogSummary
    ? p.catalogSummary.destinations
    : [p.countryID];
}

const activeCountries = Object.entries(countries)
  .filter(([id]) => staticCatalog.some((p) => destinations(p).includes(id)))
  .map(([id, source]) => ({
    id,
    name: source.en,
    alt: source.altEn || source.en,
    count: staticCatalog.filter((p) => destinations(p).includes(id)).length,
  }));

export function discover(filters: CatalogSearch, profile?: Profile) {
  const locale = 'en-GB';
  const query = filters.q.toLocaleLowerCase(locale).trim();
  const key =
    filters.sort === 'qs' ? 'qsRankNumber' : filters.sort === 'the' ? 'theRankNumber' : null;
  const matches = new Map<string, StudyMatch>();
  const needsOption =
    filters.noDeparture ||
    filters.fullFunding ||
    filters.studyMode ||
    filters.subject ||
    filters.degreeProgramId;
  const destination = filters.country || filters.moreCountries.length;
  function eligible(p: (typeof staticCatalog)[number]) {
    const options = p.catalogSummary?.studyOptions;
    if (p.catalogSummary?.discontinued) return false;
    const eligibilityFilter = filters.applyFrom !== 'indonesia' || filters.noPriorTies;
    if (eligibilityFilter && !options) return false;
    if (options) {
      const match = studyMatch(options, filters);
      if (match) matches.set(p.id, match);
      return !!match;
    }
    return (
      !needsOption &&
      (filters.teachingLanguage
        ? p.catalogSummary?.teachingLanguageLocations?.some((location) =>
            matchesTeachingLanguage(location, filters),
          )
        : !destination || destinations(p).some((id) => matchesDestination(id, filters))) &&
      (!filters.degree || p.levels.includes(filters.degree))
    );
  }
  const matched = staticCatalog
    .filter(
      (p) =>
        eligible(p) &&
        (!query ||
          [
            p.name,
            p.provider,
            p.rankingAliases?.join(' ') || '',
            p.country,
            p.summary,
            countryNames(destinations(p), ' '),
            countryNames(p.catalogSummary?.eligibleNationalities ?? [], ' '),
            countryNames(p.catalogSummary?.providerCountries ?? [], ' '),
          ]
            .join(' ')
            .toLocaleLowerCase(locale)
            .includes(query)) &&
        (filters.type === 'all' || (p.catalogSummary?.kind ?? p.type) === filters.type),
    )
    .sort((a, b) =>
      filters.sort === 'name'
        ? a.name.localeCompare(b.name, locale)
        : key
          ? (a[key] ?? Infinity) - (b[key] ?? Infinity) || a.name.localeCompare(b.name, locale)
          : profile
            ? preferenceScore(b, profile) - preferenceScore(a, profile)
            : 0,
    );
  const pages = Math.max(1, Math.ceil(matched.length / 12));
  const page = Math.min(filters.page, pages);
  const resultMatches = new Map(
    matched.flatMap((p) => {
      const match = matches.get(p.id);
      return match ? [[p.id, match] as const] : [];
    }),
  );
  return {
    matches: resultMatches,
    comparisonMatches: matches,
    items: matched.slice((page - 1) * 12, page * 12),
    total: matched.length,
    page,
    pages,
    countries: activeCountries,
    scholarships: staticCatalog.filter((p) => p.type === 'scholarship').length,
    universities: staticCatalog.filter(
      (p) => p.type === 'university' && p.catalogSummary?.kind !== 'admission',
    ).length,
  };
}
