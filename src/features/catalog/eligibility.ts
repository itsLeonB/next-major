import countries from '../../../assets/countries.json';
import type { OptionSummary } from './yaml-source';

export const applicationCountries = Object.entries(countries).sort(([, a], [, b]) =>
  a.en.localeCompare(b.en, 'en'),
);
export const isCountry = (id: string) => Object.hasOwn(countries, id);

export function canAttend({ requiredPresence }: OptionSummary, applyFrom: string[]) {
  return (
    !applyFrom.length ||
    applyFrom.some((country) =>
      requiredPresence?.every((step) => step === 'remote' || step.includes(country)),
    )
  );
}
