import { canAttend } from './eligibility';
import type { CatalogSearch } from './source';
import { matchesStudy } from './study';
import type { OptionSummary } from './yaml-source';

export type StudyMatch = OptionSummary & {
  label: 'Confirmed Match' | 'Likely Match';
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
    const superseded = options.some(
      (newer) =>
        (newer.pastYear ?? Infinity) > (option.pastYear ?? Infinity) &&
        (['degreeProgramId', 'degreeLevel', 'destinationCountry'] as const).every(
          (key) => newer[key] === option[key],
        ) &&
        // A named course keeps its identity when either version omits an optional descriptor.
        (['studyMode', 'subject', 'teachingLanguage'] as const).every(
          (key) =>
            newer[key] === option[key] ||
            (!!option.degreeProgramId && (!newer[key] || !option[key])),
        ) &&
        (!newer.roundId || !option.roundId || newer.roundId === option.roundId) &&
        (!newer.routeId || !option.routeId || newer.routeId === option.routeId),
    );
    if (superseded || !matchesStudy(option, filters)) continue;
    if (!canAttend(option, filters.applyFrom)) continue;
    if (!active.every((key) => option.confidence[key])) continue;
    if (!option.pastYear && active.every((key) => option.confidence[key] === 'confirmed')) {
      return { ...option, label: 'Confirmed Match', activeConditions: active };
    }
    if (filters.likely) likely ??= { ...option, label: 'Likely Match', activeConditions: active };
  }
  return likely;
}
