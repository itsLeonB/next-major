import countries from '../../../assets/countries.json';
import type { CatalogSearch } from './source';
import type { OptionSummary, StudyOption } from './yaml-source';
import { evaluateTeachingLanguage } from './teaching-language';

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

export function matchesStudy(
  option: StudyOption & Pick<OptionSummary, 'language'>,
  filters: CatalogSearch,
) {
  const fields: Record<string, string[]> = subjectGroups;
  return (
    (!filters.degree || filters.degree === option.degreeLevel) &&
    (!filters.studyMode ||
      (option.degreeLevel === 'S2' && filters.studyMode === option.studyMode)) &&
    matchesDestination(option.destinationCountry, filters) &&
    (!filters.subject.length ||
      filters.subject.some(
        (subject) =>
          subject === option.subject ||
          (Object.hasOwn(fields, subject) &&
            !!option.subject &&
            fields[subject]!.includes(option.subject)),
      )) &&
    evaluateTeachingLanguage(option.language, filters).matches &&
    (!filters.degreeProgramId || filters.degreeProgramId === option.degreeProgramId)
  );
}
