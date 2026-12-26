import countries from '../../../assets/countries.json';
import type { CatalogSearch } from './source';
import type { OptionSummary } from './yaml-source';

export const applicationCountries = Object.entries(countries).sort(([, a], [, b]) => a.en.localeCompare(b.en, 'en'));
export const isCountry = (id: string) => Object.hasOwn(countries, id);

export function eligibilityConfidence({ confidence, requiredPresence }: OptionSummary, filters: CatalogSearch) {
  if (!requiredPresence?.every(step => step === 'remote' || step.includes(filters.applyFrom))) return;
  const required = [confidence.nationality, confidence.residence, confidence.attendance];
  if (filters.noPriorTies) required.push(confidence.noPriorTies);
  if (required.includes(undefined)) return;
  return required.includes('assumed') ? 'assumed' : 'confirmed';
}
