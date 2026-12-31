import countries from '../../../assets/countries.json';
import type { CatalogSearch } from './source';
import type { OptionSummary, StudyOption } from './yaml-source';
import type { LanguageLocation } from './teaching-language';

export const subjectGroups = {
  Technology: [
    'Computer Science',
    'Software Engineering',
    'Information Systems',
    'Data Science',
    'Cybersecurity',
    'FinTech',
    'Informatics',
    'Information Technology',
  ],
  Business: ['Accounting', 'Finance', 'Management', 'Marketing'],
  Engineering: ['Civil Engineering', 'Electrical Engineering', 'Mechanical Engineering'],
  Science: ['Biology', 'Chemistry', 'Mathematics', 'Physics'],
  Health: ['Medicine', 'Nursing', 'Public Health'],
  'Social Sciences': ['Economics', 'Political Science', 'Psychology', 'Sociology'],
};
export const subjects = Object.entries(subjectGroups).flatMap(([group, fields]) => [
  group,
  ...fields,
]);

const locations: Record<string, { en: string; region?: string }> = countries;
export const regions = new Map(
  Object.values(locations).flatMap(({ region }) =>
    region ? [['region-' + region.toLowerCase().replace(' ', '-'), region] as const] : [],
  ),
);
export function matchesDestination(
  country: string,
  { country: first, moreCountries }: CatalogSearch,
) {
  const region = locations[country]?.region;
  return (
    (!first && !moreCountries.length) ||
    [first, ...moreCountries].some((id) => id === country || (region && regions.get(id) === region))
  );
}

export function matchesTeachingLanguage(location: LanguageLocation, filters: CatalogSearch) {
  const finding = location.finding;
  return (
    matchesDestination(location.country, filters) &&
    (!finding || !('result' in finding) || finding.result !== 'fail') &&
    location.languages.includes(filters.teachingLanguage) &&
    (location.countryDefault || finding?.confidence !== 'assumed' || filters.likely)
  );
}

export function matchesStudy(
  option: StudyOption & Pick<OptionSummary, 'teachingLanguageLocation'>,
  filters: CatalogSearch,
) {
  const fields: Record<string, string[]> = subjectGroups;
  return (
    (!filters.degree || filters.degree === option.degreeLevel) &&
    (!filters.studyMode ||
      (option.degreeLevel === 'S2' && filters.studyMode === option.studyMode)) &&
    matchesDestination(option.destinationCountry, filters) &&
    (!filters.subject ||
      filters.subject === option.subject ||
      (Object.hasOwn(fields, filters.subject) &&
        !!option.subject &&
        fields[filters.subject]!.includes(option.subject))) &&
    (!filters.teachingLanguage ||
      matchesTeachingLanguage(
        option.teachingLanguageLocation ?? {
          country: option.destinationCountry,
          languages:
            option.teachingLanguages ?? (option.teachingLanguage ? [option.teachingLanguage] : []),
        },
        filters,
      )) &&
    (!filters.degreeProgramId || filters.degreeProgramId === option.degreeProgramId)
  );
}
