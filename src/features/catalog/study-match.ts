import { eligibilityConfidence } from './eligibility';
import type { CatalogSearch } from './source';
import type { OptionSummary } from './yaml-source';

export type StudyMatch = { id: string; label: 'Confirmed Match' | 'Likely Match'; pastYear?: number };

export function studyMatch(options: OptionSummary[], filters: CatalogSearch): StudyMatch | undefined {
  let likely: StudyMatch | undefined;
  // A failed current rule must not fall back to older, more generous terms.
  const latest = Math.max(...options.map(option => option.pastYear ?? Infinity));
  for (const option of options) {
    if ((option.pastYear ?? Infinity) !== latest) continue;
    const { confidence } = option;
    const eligibility = eligibilityConfidence(option, filters);
    if (!eligibility) continue;
    if (filters.degree && (option.degreeLevel !== filters.degree || !confidence.degreeLevel)) continue;
    if (filters.country && (option.destinationCountry !== filters.country || !confidence.destinationCountry)) continue;
    const assumed = eligibility === 'assumed' || (filters.degree && confidence.degreeLevel === 'assumed') || (filters.country && confidence.destinationCountry === 'assumed');
    if (!option.pastYear && !assumed) return { id: option.id, label: 'Confirmed Match' };
    if (filters.likely) likely ??= { id: option.id, label: 'Likely Match', pastYear: option.pastYear };
  }
  return likely;
}
