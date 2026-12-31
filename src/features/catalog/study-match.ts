import { canAttend } from './eligibility';
import type { CatalogSearch } from './source';
import { matchesStudy } from './study';
import type { OptionSummary } from './yaml-source';
import { explicitLanguages } from './teaching-language';

export type StudyMatch = OptionSummary & {
  label: 'Confirmed Match' | 'Likely Match' | 'Match';
  activeConditions: (keyof OptionSummary['confidence'])[];
};

export function studyMatch(
  options: OptionSummary[],
  filters: CatalogSearch,
): StudyMatch | undefined {
  const active: (keyof OptionSummary['confidence'])[] = ['nationality', 'residence', 'attendance'];
  if (filters.noPriorTies) active.push('noPriorTies');
  if (filters.degree || filters.studyMode) active.push('degreeLevel');
  if (filters.country || filters.moreCountries.length) active.push('destinationCountry');
  for (const key of [
    'studyMode',
    'subject',
    'teachingLanguage',
    'degreeProgramId',
    'noDeparture',
    'fullFunding',
  ] as const) {
    if (filters[key]) active.push(key);
  }
  let likely: StudyMatch | undefined;
  for (const option of options) {
    // Compare terms before eligibility: a newer failure still replaces older terms in the same scope.
    const superseded = options.some((newer) => {
      const oldLanguages = explicitLanguages(option),
        newLanguages = explicitLanguages(newer);
      return (
        (newer.pastYear ?? Infinity) > (option.pastYear ?? Infinity) &&
        (['degreeProgramId', 'degreeLevel', 'destinationCountry'] as const).every(
          (key) => newer[key] === option[key],
        ) &&
        // A named course keeps its identity when either version omits an optional descriptor.
        (['studyMode', 'subject'] as const).every(
          (key) =>
            newer[key] === option[key] ||
            (!!option.degreeProgramId && (!newer[key] || !option[key])),
        ) &&
        ((oldLanguages.length === newLanguages.length &&
          oldLanguages.every((language) => newLanguages.includes(language))) ||
          (!!option.degreeProgramId && (!oldLanguages.length || !newLanguages.length))) &&
        (!newer.roundId || !option.roundId || newer.roundId === option.roundId) &&
        (!newer.routeId || !option.routeId || newer.routeId === option.routeId)
      );
    });
    if (superseded || !matchesStudy(option, filters)) continue;
    if (!canAttend(option, filters.applyFrom)) continue;
    const languageDefault = option.teachingLanguageLocation?.countryDefault;
    const inheritedLanguage =
      option.teachingLanguageLocation?.fromDegreeProgram ||
      (option.teachingLanguageLocation &&
        !option.findings?.teachingLanguage &&
        !option.confidence.teachingLanguage);
    const conditions = active.filter(
      (key) => key !== 'teachingLanguage' || (!languageDefault && !inheritedLanguage),
    );
    if (!conditions.every((key) => option.confidence[key])) continue;
    if (!option.pastYear && conditions.every((key) => option.confidence[key] === 'confirmed')) {
      const unverifiedLanguage =
        filters.teachingLanguage &&
        (option.teachingLanguageLocation?.countryDefault || !option.confidence.teachingLanguage);
      return {
        ...option,
        label: unverifiedLanguage ? 'Match' : 'Confirmed Match',
        activeConditions: active,
      };
    }
    if (filters.likely) likely ??= { ...option, label: 'Likely Match', activeConditions: active };
  }
  return likely;
}
