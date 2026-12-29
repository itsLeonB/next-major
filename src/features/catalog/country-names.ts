import countries from '../../../assets/countries.json';

export function countryNames(ids: string[], separator = ', ') {
  return ids
    .map((id) => (countries as Record<string, { en: string }>)[id]?.en ?? id)
    .join(separator);
}
