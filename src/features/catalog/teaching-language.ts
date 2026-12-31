import type { StudyOption, Verification } from './yaml-source';

export type LanguageLocation = {
  country: string;
  languages: string[];
  countryDefault?: boolean;
  fromDegreeProgram?: boolean;
  sourceUrls?: string[];
  finding?: NonNullable<StudyOption['findings']>['teachingLanguage'];
};
export type TeachingLanguage = {
  teachingLanguage?: string;
  teachingLanguages?: string[];
  // A country-based assumption does not establish the course's own teaching language.
  teachingLanguageAssumption?: string;
};
export type CountryLanguages = Record<
  string,
  { en: string; teachingLanguages?: string[]; teachingLanguageSources?: string[] }
>;

export function explicitLanguages(record: TeachingLanguage, verification?: Verification) {
  if (
    record.teachingLanguageAssumption ||
    verification?.conflicts?.some(({ field }) =>
      ['teachinglanguage', 'teachinglanguages'].includes(field.toLowerCase()),
    )
  )
    return [];
  return record.teachingLanguages ?? (record.teachingLanguage ? [record.teachingLanguage] : []);
}

export function languageLocations(
  destinations: string[],
  languages: string[],
  countries: CountryLanguages,
  requiredLocations = false,
): LanguageLocation[] {
  return destinations.map((country) => {
    const defaults = country === 'international' ? undefined : countries[country];
    return languages.length
      ? { country, languages }
      : {
          country,
          languages:
            requiredLocations && destinations.length > 1 ? [] : (defaults?.teachingLanguages ?? []),
          countryDefault: true,
          sourceUrls: defaults?.teachingLanguageSources ?? [],
        };
  });
}

export function optionLanguages(
  option: TeachingLanguage & { destinationCountry: string },
  finding: NonNullable<StudyOption['findings']>['teachingLanguage'],
  programLanguages: string[],
  countries: CountryLanguages,
): LanguageLocation {
  if (finding && 'result' in finding && finding.result === 'fail')
    return { country: option.destinationCountry, languages: [] };
  const uncertain = finding?.confidence === 'unknown' || finding?.confidence === 'conflicting';
  const languages = uncertain ? [] : explicitLanguages(option);
  // Unknown is a gap; conflicting claims must use the country rule instead.
  if (!languages.length && finding?.confidence !== 'conflicting' && programLanguages.length)
    return {
      country: option.destinationCountry,
      languages: programLanguages,
      fromDegreeProgram: true,
    };
  return languageLocations([option.destinationCountry], languages, countries)[0]!;
}
