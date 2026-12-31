import type { CatalogSearch, PublicOpportunity } from './source';
import { matchesDestination } from './study';
import type {
  Admission,
  DegreeProgram,
  OptionSummary,
  Provider,
  PublishedProgram,
  Scholarship,
  StudyOption,
  Verification,
} from './yaml-source';

type Finding = NonNullable<StudyOption['findings']>['teachingLanguage'];
type LanguageRecord = {
  teachingLanguage?: string;
  teachingLanguages?: string[];
  teachingLanguageAssumption?: string;
  verification?: Verification;
};
export type CountryLanguages = Record<
  string,
  {
    en: string;
    teachingLanguages?: string[];
    teachingLanguageSources?: string[];
  }
>;
export type PublishedTeachingLanguage = {
  locations: {
    country: string;
    languages: string[];
    provenance: 'own' | 'program' | 'country';
    sourceUrls: string[];
  }[];
  historicalLanguages: string[];
  blocked: boolean;
  requiresLikely: boolean;
  confidence: 'confirmed' | 'assumed' | 'unverified';
  evidence: (LanguageRecord & { scope: 'own' | 'shared' | 'program'; finding?: Finding })[];
};

function explicitLanguages(record: LanguageRecord) {
  if (
    record.teachingLanguageAssumption ||
    record.verification?.conflicts?.some(({ field }) =>
      ['teachinglanguage', 'teachinglanguages'].includes(field.toLowerCase()),
    )
  )
    return [];
  return record.teachingLanguages ?? (record.teachingLanguage ? [record.teachingLanguage] : []);
}
function evidence(record: LanguageRecord, scope: 'own' | 'shared' | 'program', finding?: Finding) {
  const { teachingLanguage, teachingLanguages, teachingLanguageAssumption, verification } = record;
  return {
    scope,
    teachingLanguage,
    teachingLanguages,
    teachingLanguageAssumption,
    verification,
    finding,
  };
}
type Subject = Provider | Admission | Scholarship | DegreeProgram;

export function publishTeachingLanguages(
  input: Subject | { option: StudyOption; opportunity: Scholarship },
  {
    countries,
    programs,
  }: {
    countries: CountryLanguages;
    programs: ReadonlyMap<string, DegreeProgram>;
  },
): PublishedTeachingLanguage {
  const subject = 'option' in input ? input.option : input;
  const own = 'findings' in subject ? subject.findings?.teachingLanguage : undefined;
  const shared =
    'option' in input
      ? input.opportunity.sharedFindings?.teachingLanguage
      : 'sharedFindings' in input
        ? input.sharedFindings?.teachingLanguage
        : undefined;
  const facts = [shared, own];
  const finding =
    facts.find((fact) => fact && 'result' in fact && fact.result === 'fail') ?? own ?? shared;
  const blocked = !!finding && 'result' in finding && finding.result === 'fail';
  const programId = 'degreeProgramId' in subject ? subject.degreeProgramId : undefined;
  const program = programId ? programs.get(programId) : undefined;
  const historicalLanguages =
    subject.teachingLanguages ?? (subject.teachingLanguage ? [subject.teachingLanguage] : []);
  const ownLanguages = explicitLanguages(subject);
  const programLanguages = program ? explicitLanguages(program) : [];
  const ownOrShared = own ?? shared;
  const uncertain =
    ownOrShared?.confidence === 'unknown' || ownOrShared?.confidence === 'conflicting';
  if (
    !uncertain &&
    programLanguages.length &&
    ownLanguages.some((language) => !programLanguages.includes(language))
  )
    throw new Error('Incompatible Degree Program: ' + programId);
  let languages = uncertain || blocked ? [] : ownLanguages;
  let provenance: 'own' | 'program' | 'country' = 'own';
  if (
    !languages.length &&
    !blocked &&
    finding?.confidence !== 'conflicting' &&
    programLanguages.length
  ) {
    languages = programLanguages;
    provenance = 'program';
  }
  if (!languages.length && !blocked) provenance = 'country';
  const destinations =
    'destinationCountry' in subject
      ? [subject.destinationCountry]
      : 'studyLocations' in subject
        ? subject.studyLocations
        : 'destinations' in subject
          ? subject.destinations
          : [subject.country ?? ''];
  const requiredLocations =
    'studyLocations' in subject || (!!program && program.studyLocations.length > 1);
  const locations = destinations.map((country) => {
    const defaults = country === 'international' ? undefined : countries[country];
    return {
      country,
      languages: blocked
        ? []
        : languages.length
          ? languages
          : requiredLocations && (program ? program.studyLocations.length : destinations.length) > 1
            ? []
            : (defaults?.teachingLanguages ?? []),
      provenance,
      sourceUrls: provenance === 'country' ? (defaults?.teachingLanguageSources ?? []) : [],
    };
  });
  const inherited = provenance === 'program';
  return {
    locations,
    historicalLanguages,
    blocked,
    requiresLikely: provenance !== 'country' && finding?.confidence === 'assumed',
    // Inherited assumed findings keep their Likely gate, but do not lower the label.
    confidence:
      provenance === 'country' || !finding || !('result' in finding)
        ? 'unverified'
        : inherited
          ? 'confirmed'
          : finding.confidence === 'assumed'
            ? 'assumed'
            : 'confirmed',
    evidence: [
      evidence(subject, 'own', own),
      ...(shared ? [evidence({}, 'shared', shared)] : []),
      ...(program ? [evidence(program, 'program')] : []),
    ],
  };
}

export function evaluateTeachingLanguage(
  language: PublishedTeachingLanguage,
  filters: CatalogSearch,
) {
  if (!filters.teachingLanguage.length) return { matches: true, confidence: 'confirmed' as const };
  return {
    matches:
      !language.blocked &&
      (!language.requiresLikely || filters.likely) &&
      language.locations.some(
        (location) =>
          matchesDestination(location.country, filters) &&
          filters.teachingLanguage.some((choice) => location.languages.includes(choice)),
      ),
    confidence: language.confidence,
  };
}

export function selectTeachingLanguageDisclosure(
  subject:
    | { listing: PublicOpportunity; match?: OptionSummary }
    | { option: OptionSummary }
    | { program: PublishedProgram },
) {
  const language =
    'program' in subject
      ? subject.program.language
      : 'option' in subject
        ? subject.option.language
        : (subject.match?.language ?? subject.listing.catalogSummary?.language);
  return {
    locations:
      language?.locations.map(({ provenance, ...location }) => ({
        ...location,
        countryDefault: provenance === 'country' && location.languages.length > 0,
      })) ?? [],
    evidence:
      language?.evidence
        .filter(
          (fact) =>
            fact.finding ||
            fact.teachingLanguage ||
            fact.teachingLanguages?.length ||
            fact.teachingLanguageAssumption ||
            fact.verification?.conflicts?.some(({ field }) =>
              ['teachinglanguage', 'teachinglanguages'].includes(field.toLowerCase()),
            ),
        )
        .map((fact) => ({
          ...fact,
          // Program details already show the record's complete verification once.
          verification:
            fact.verification && !('program' in subject && fact.scope === 'own')
              ? {
                  ...fact.verification,
                  conflicts: fact.verification.conflicts?.filter(({ field }) =>
                    ['teachinglanguage', 'teachinglanguages'].includes(field.toLowerCase()),
                  ),
                }
              : undefined,
        })) ?? [],
    university: 'listing' in subject && subject.listing.catalogSummary?.kind === 'university',
  };
}
