import { canAttend } from './eligibility';
import type { CatalogSearch } from './source';
import { matchesStudy } from './study';
import type { OptionSummary } from './yaml-source';
import { evaluateTeachingLanguage } from './teaching-language';

export type StudyMatch = OptionSummary & {
  label: 'Confirmed Match' | 'Likely Match' | 'Match';
  activeConditions: (keyof OptionSummary['confidence'])[];
};

export function studyMatch(
  options: OptionSummary[],
  filters: CatalogSearch,
): StudyMatch | undefined {
  const active: (keyof OptionSummary['confidence'])[] = ['nationality', 'residence'];
  if (filters.applyFrom.length) active.push('attendance');
  if (filters.subject.length) active.push('subject');
  if (filters.teachingLanguage.length) active.push('teachingLanguage');
  if (filters.noPriorTies) active.push('noPriorTies');
  if (filters.degree || filters.studyMode) active.push('degreeLevel');
  if (filters.country || filters.moreCountries.length) active.push('destinationCountry');
  for (const key of ['studyMode', 'degreeProgramId', 'noDeparture', 'fullFunding'] as const) {
    if (filters[key]) active.push(key);
  }
  let likely: StudyMatch | undefined;
  for (const option of options) {
    // Compare terms before eligibility: a newer failure still replaces older terms in the same scope.
    const superseded = options.some((newer) => {
      const oldLanguages = option.language.historicalLanguages,
        newLanguages = newer.language.historicalLanguages;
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
    const language = evaluateTeachingLanguage(option.language, filters);
    const conditions = active.filter((key) => key !== 'teachingLanguage');
    if (!conditions.every((key) => option.confidence[key])) continue;
    if (
      !option.pastYear &&
      language.confidence !== 'assumed' &&
      conditions.every((key) => option.confidence[key] === 'confirmed')
    ) {
      const unverifiedLanguage = language.confidence === 'unverified';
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
