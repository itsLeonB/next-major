import { canAttend } from './eligibility';
import type { CatalogSearch } from './source';
import { matchesStudy } from './study';
import type { OptionSummary } from './yaml-source';

export type StudyMatch = OptionSummary & { label: 'Confirmed Match' | 'Likely Match' };

export function studyMatch(options: OptionSummary[], filters: CatalogSearch): StudyMatch | undefined {
  const active: (keyof OptionSummary['confidence'])[] = ['nationality', 'residence', 'attendance'];
  if (filters.noPriorTies) active.push('noPriorTies');
  if (filters.degree || filters.studyMode) active.push('degreeLevel');
  if (filters.country || filters.moreCountries.length) active.push('destinationCountry');
  for (const key of ['studyMode', 'subject', 'teachingLanguage', 'degreeProgramId', 'noDeparture', 'fullFunding'] as const) {
    if (filters[key]) active.push(key);
  }
  let likely: StudyMatch | undefined;
  // A failed current rule must not fall back to older, more generous terms.
  const latest = Math.max(...options.map(option => option.pastYear ?? Infinity));
  for (const option of options) {
    if ((option.pastYear ?? Infinity) !== latest || !matchesStudy(option, filters)) continue;
    if (!canAttend(option, filters.applyFrom)) continue;
    if (!active.every(key => option.confidence[key])) continue;
    if (!option.pastYear && active.every(key => option.confidence[key] === 'confirmed')) {
      return { ...option, label: 'Confirmed Match' };
    }
    if (filters.likely) likely ??= { ...option, label: 'Likely Match' };
  }
  return likely;
}
