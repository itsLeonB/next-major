import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { parse } from 'yaml';
import defaultCountries from '../assets/countries.json' with { type: 'json' };
import {
  programRecord,
  type DegreeProgram,
  type OptionSummary,
  type PublishedProgram,
  roundRecord,
  type ApplicationRound,
  admissionRecord,
  providerRecord,
  scholarshipRecord,
  type Admission,
  type Provider,
  type Scholarship,
} from '../src/features/catalog/yaml-source';
import { sourceID } from '../src/features/catalog/source';
import type { PublicOpportunity } from '../src/features/catalog/source';
import { staticLogo } from './catalog-assets';
import {
  explicitLanguages,
  languageLocations,
  optionLanguages,
  type CountryLanguages,
} from '../src/features/catalog/teaching-language';

async function records(directory: string) {
  return (await readdir(directory)).filter((name) => /\.ya?ml$/.test(name)).sort();
}
async function yaml(path: string) {
  return parse(await readFile(path, 'utf8'), { uniqueKeys: true });
}

async function readRounds(path: string) {
  if (!(await readdir(path)).includes('rounds')) return;
  const directory = join(path, 'rounds');
  const rounds: ApplicationRound[] = [];
  for (const file of await records(directory)) {
    const id = sourceID.parse(file.replace(/\.ya?ml$/, ''));
    if (rounds.some((round) => round.id === id))
      throw new Error(`Duplicate Round ID in ${path}: ${id}`);
    rounds.push({ id, ...roundRecord.parse(await yaml(join(directory, file))) });
  }
  return rounds.length ? rounds : undefined;
}

type Support = {
  countries?: CountryLanguages;
  logos?: Record<string, { data_uri: string }>;
};
export async function readCatalog(
  source: string,
  { countries = defaultCountries, logos }: Support = {},
) {
  for (const path of await readdir(source, { recursive: true })) {
    if (
      /\.ya?ml$/i.test(path) &&
      !/^((providers|programs)\/[^/]+|(admissions|scholarships)\/[^/]+\/(opportunity|rounds\/[^/]+))\.ya?ml$/.test(
        path,
      )
    ) {
      throw new Error('Unexpected Catalog YAML path: ' + path);
    }
  }
  const providers = new Map<string, Provider & { logoPath?: string; countryName?: string }>();
  for (const file of await records(join(source, 'providers'))) {
    const id = sourceID.parse(file.replace(/\.ya?ml$/, ''));
    if (id.startsWith('manual-')) throw new Error('Private Provider IDs cannot enter the Catalog');
    if (providers.has(id)) throw new Error(`Duplicate Provider ID: ${id}`);
    const record = providerRecord.parse(await yaml(join(source, 'providers', file)));
    providers.set(id, {
      id,
      ...record,
      logoPath: record.logo ? staticLogo(record.logo, logos).path : undefined,
      countryName: (countries as Record<string, { en: string }>)[record.country ?? '']?.en,
    });
  }
  const opportunities: ((Admission | Scholarship) & { rounds?: ApplicationRound[] })[] = [];
  const sourceDirectories = await readdir(source);
  const programs = new Map<string, DegreeProgram>();
  if (sourceDirectories.includes('programs'))
    for (const file of await records(join(source, 'programs'))) {
      const id = sourceID.parse(file.replace(/\.ya?ml$/, ''));
      if (id.startsWith('manual-'))
        throw new Error('Private Degree Program IDs cannot enter the Catalog');
      if (programs.has(id) || providers.has(id)) throw new Error('Duplicate Catalog ID: ' + id);
      const program = programRecord.parse(await yaml(join(source, 'programs', file)));
      if (new Set(program.universities).size !== program.universities.length)
        throw new Error('Duplicate University reference: ' + id);
      for (const ref of program.universities)
        if (!providers.get(ref)?.university)
          throw new Error('Expected Degree Program University: ' + ref);
      for (const country of program.studyLocations)
        if (!Object.hasOwn(countries, country)) throw new Error('Unknown country: ' + country);
      programs.set(id, { id, ...program });
    }
  for (const kind of ['scholarship', 'admission'] as const) {
    const category = kind === 'admission' ? 'admissions' : 'scholarships';
    if (!sourceDirectories.includes(category)) continue;
    for (const directory of (await readdir(join(source, category))).sort()) {
      const id = sourceID.parse(directory);
      if (
        providers.has(id) ||
        programs.has(id) ||
        opportunities.some((opportunity) => opportunity.id === id)
      )
        throw new Error(`Duplicate Catalog ID: ${id}`);
      if (id.startsWith('manual-'))
        throw new Error('Private Opportunity IDs cannot enter the Catalog');
      const path = join(source, category, directory);
      const files = await records(path);
      if (files.length !== 1 || !/^opportunity\.ya?ml$/.test(files[0]!))
        throw new Error(`Expected one Opportunity record for ${id}; put Round files in rounds/`);
      const input = await yaml(join(path, files[0]!));
      const record =
        kind === 'scholarship'
          ? { ...scholarshipRecord.parse(input), id, kind }
          : { ...admissionRecord.parse(input), id, kind };
      const courses = record.degreePrograms ?? [];
      if (new Set(courses).size !== courses.length)
        throw new Error('Duplicate Degree Program reference: ' + id);
      for (const ref of courses)
        if (!programs.has(ref)) throw new Error('Unresolved Degree Program: ' + ref);
      const refs = [record.primaryProvider, ...(record.additionalProviders ?? [])];
      if (new Set(refs).size !== refs.length)
        throw new Error(`Duplicate Provider reference: ${id}`);
      for (const ref of refs)
        if (!providers.has(ref)) throw new Error(`Unresolved Provider: ${ref}`);
      opportunities.push({ ...record, rounds: await readRounds(path) });
    }
  }
  for (const opportunity of opportunities) {
    if (opportunity.kind === 'admission' && !providers.get(opportunity.primaryProvider)?.university)
      throw new Error(`Admission requires a University primary Provider: ${opportunity.id}`);
    if (opportunity.kind !== 'scholarship') continue;
    const optionIds = new Set<string>();
    for (const option of opportunity.studyOptions ?? []) {
      if (optionIds.has(option.id)) throw new Error('Duplicate Study Option: ' + option.id);
      optionIds.add(option.id);
      if (
        option.destinationCountry === 'international' ||
        (option.sourceUrl && !opportunity.verification.sourceUrls.includes(option.sourceUrl))
      )
        throw new Error('Unsupported Study Option: ' + option.id);
      if (
        !opportunity.destinations.includes(option.destinationCountry) ||
        !opportunity.levels.includes(option.degreeLevel)
      )
        throw new Error('Invalid Study Option terms: ' + option.id);
      const round = opportunity.rounds?.find((item) => item.id === option.roundId);
      if (option.roundId && !round)
        throw new Error('Unknown Study Option Round: ' + option.roundId);
      if (option.routeId && !round?.routes?.some((route) => route.id === option.routeId))
        throw new Error('Unknown Study Option Route: ' + option.routeId);
      if (option.degreeProgramId) {
        const course = programs.get(option.degreeProgramId);
        const languageFinding =
          option.findings?.teachingLanguage ?? opportunity.sharedFindings?.teachingLanguage;
        const unresolvedLanguage =
          languageFinding?.confidence === 'unknown' ||
          languageFinding?.confidence === 'conflicting';
        if (
          !course ||
          !opportunity.degreePrograms?.includes(course.id) ||
          course.level !== option.degreeLevel ||
          !course.studyLocations.includes(option.destinationCountry) ||
          (option.subject && !course.subjects.includes(option.subject)) ||
          (!unresolvedLanguage &&
            explicitLanguages(course, course.verification).length > 0 &&
            explicitLanguages(option).some(
              (language) => !explicitLanguages(course, course.verification).includes(language),
            ))
        )
          throw new Error('Incompatible Degree Program: ' + option.degreeProgramId);
      }
    }
    for (const ref of opportunity.eligibleUniversities ?? [])
      if (!providers.get(ref)?.university) throw new Error(`Expected eligible University: ${ref}`);
    for (const ref of opportunity.relatedAdmissions ?? [])
      if (!opportunities.some((record) => record.id === ref && record.kind === 'admission'))
        throw new Error(`Expected related Admission Opportunity: ${ref}`);
  }
  if (!opportunities.length && ![...providers.values()].some((provider) => provider.university))
    throw new Error('Expected at least one Catalog listing');
  for (const provider of providers.values())
    if (provider.country && !Object.hasOwn(countries, provider.country))
      throw new Error(`Unknown Provider country: ${provider.country}`);
  for (const opportunity of opportunities)
    for (const country of [
      ...opportunity.destinations,
      ...(opportunity.eligibleNationalities ?? []),
    ])
      if (!Object.hasOwn(countries, country)) throw new Error(`Unknown country: ${country}`);

  return { providers, opportunities, programs };
}

export async function buildCatalog(
  source = 'assets/catalog',
  output = 'assets/catalog/generated',
  { countries = defaultCountries, logos }: Support = {},
) {
  const { providers, opportunities, programs } = await readCatalog(source, { countries, logos });
  const link = (record: { id: string; name: string }) => ({ id: record.id, name: record.name });
  const courses: PublishedProgram[] = [...programs.values()].map((program) => ({
    ...program,
    teachingLanguageLocations: languageLocations(
      program.studyLocations,
      explicitLanguages(program, program.verification),
      countries,
      true,
    ),
    universities: program.universities.map((id) => link(providers.get(id)!)),
    admissions: opportunities
      .filter((item) => item.kind === 'admission' && item.degreePrograms?.includes(program.id))
      .map(link),
    scholarships: opportunities
      .filter((item) => item.kind === 'scholarship' && item.degreePrograms?.includes(program.id))
      .map(link),
  }));
  const details = opportunities.map((opportunity) => {
    const related = [opportunity.primaryProvider, ...(opportunity.additionalProviders ?? [])].map(
      (id) => providers.get(id)!,
    );
    const countryID = opportunity.destinations[0]!;
    const country = (countries as Record<string, { en: string }>)[countryID]!.en;
    const card: PublicOpportunity = {
      id: opportunity.id,
      name: opportunity.name,
      provider: related.map((provider) => provider.name).join(' · '),
      type: opportunity.kind === 'admission' ? 'university' : 'scholarship',
      countryID,
      country,
      levels: opportunity.levels,
      funding: opportunity.kind === 'scholarship' ? opportunity.funding : '',
      fundingTag: opportunity.kind === 'scholarship' ? opportunity.funding : '',
      summary: opportunity.description,
      cardSummary: opportunity.description,
      requirements: [
        'Check current eligibility and application requirements on the official website.',
      ],
      studyType: '',
      url: opportunity.website,
      logoLabel: opportunity.name,
      logoPath: opportunity.logo ? staticLogo(opportunity.logo, logos).path : '/assets/brand.svg',
      logoDark: undefined,
      note: undefined,
      city: undefined,
      rankingAliases: undefined,
      qsRank: undefined,
      qsRankNumber: undefined,
      qsYear: undefined,
      qsSource: undefined,
      theRank: undefined,
      theRankNumber: undefined,
      theYear: undefined,
      theSource: undefined,
      verifiedAt: opportunity.verification.lastVerifiedAt,
      catalogSummary: {
        verificationStatus: opportunity.verification.status,
        teachingLanguageLocations: opportunity.destinations.map((destinationCountry) => {
          const finding =
            opportunity.kind === 'scholarship'
              ? opportunity.sharedFindings?.teachingLanguage
              : undefined;
          return {
            ...optionLanguages(
              {
                destinationCountry,
                teachingLanguages: explicitLanguages(opportunity, opportunity.verification),
              },
              finding,
              [],
              countries,
            ),
            finding,
          };
        }),
        discontinued: opportunity.kind === 'scholarship' ? opportunity.discontinued : undefined,
        studyOptions:
          opportunity.kind === 'scholarship'
            ? opportunity.studyOptions?.map(({ findings, pastTerms, ...terms }) => {
                const confidence: OptionSummary['confidence'] = {};
                const rules = { ...opportunity.sharedFindings, ...findings };
                for (const [key, finding] of Object.entries(rules)) {
                  if ('result' in finding && finding.result === 'pass')
                    confidence[key as keyof typeof confidence] = finding.confidence;
                }
                const course = terms.degreeProgramId
                  ? programs.get(terms.degreeProgramId)
                  : undefined;
                const languageFinding =
                  [opportunity.sharedFindings?.teachingLanguage, findings?.teachingLanguage].find(
                    (finding) => finding && 'result' in finding && finding.result === 'fail',
                  ) ?? rules.teachingLanguage;
                const teachingLanguageLocation = {
                  ...optionLanguages(
                    terms,
                    languageFinding,
                    course ? explicitLanguages(course, course.verification) : [],
                    course && course.studyLocations.length > 1 ? {} : countries,
                  ),
                  finding: languageFinding,
                };
                const { nationality, attendance } = rules;
                if (
                  nationality &&
                  'countries' in nationality &&
                  nationality.countries.length &&
                  !nationality.countries.includes('indonesia')
                )
                  delete confidence.nationality;
                const requiredPresence =
                  attendance && 'steps' in attendance
                    ? attendance.steps.map((step) => step.presence)
                    : undefined;
                return {
                  ...terms,
                  teachingLanguageLocation,
                  findings: Object.fromEntries(
                    Object.entries(rules).filter(
                      ([key, fact]) => key === 'teachingLanguage' || fact.confidence === 'assumed',
                    ),
                  ),
                  pastTerms,
                  degreeProgramName: terms.degreeProgramId
                    ? programs.get(terms.degreeProgramId)!.name
                    : undefined,
                  pastYear: pastTerms?.year,
                  confidence,
                  requiredPresence,
                };
              })
            : undefined,
        kind: opportunity.kind,
        hasRounds: opportunity.rounds?.length ? true : undefined,
        destinations: opportunity.destinations,
        destinationsComplete: opportunity.destinationsComplete,
        providerCountries: [
          ...new Set(related.flatMap((provider) => (provider.country ? [provider.country] : []))),
        ],
        eligibleNationalities: opportunity.eligibleNationalities,
        applicationMethod:
          opportunity.kind === 'scholarship'
            ? opportunity.applicationMethod
            : 'separate-application',
      },
      catalog: {
        kind: 'opportunity',
        rounds: opportunity.rounds,
        verification: opportunity.verification,
        providers: related,
        destinations: opportunity.destinations,
        eligibleNationalities: opportunity.eligibleNationalities,
        degreePrograms: opportunity.degreePrograms,
        ...(opportunity.kind === 'scholarship'
          ? {
              applicationMethod: opportunity.applicationMethod,
              eligibleFields: opportunity.eligibleFields,
              sharedFindings: opportunity.sharedFindings,
              studyOptions: opportunity.studyOptions,
              eligibleUniversities: opportunity.eligibleUniversities?.map((id) =>
                link(providers.get(id)!),
              ),
              eligibleUniversitiesComplete: opportunity.eligibleUniversitiesComplete,
              relatedAdmissions: opportunity.relatedAdmissions?.map((id) =>
                link(opportunities.find((record) => record.id === id)!),
              ),
            }
          : {}),
      },
    };
    return { schemaVersion: 1, opportunity, providers: related, card };
  });
  const universities = [...providers.values()]
    .filter((provider) => provider.university)
    .map((provider) => {
      const countryID = provider.country ?? '';
      const country = (countries as Record<string, { en: string }>)[countryID]?.en ?? '';
      const qs = provider.university!.rankings?.find((ranking) => ranking.system === 'qs');
      const the = provider.university!.rankings?.find((ranking) => ranking.system === 'the');
      const card: PublicOpportunity = {
        id: provider.id,
        name: provider.name,
        provider: provider.name,
        type: 'university',
        countryID,
        country,
        summary: provider.description ?? '',
        cardSummary: provider.description ?? '',
        levels: [],
        requirements: [],
        funding: '',
        fundingTag: '',
        studyType: '',
        url: provider.website,
        logoLabel: provider.name,
        logoPath: provider.logoPath ?? '/assets/brand.svg',
        logoDark: undefined,
        note: undefined,
        city: provider.university!.city,
        rankingAliases: undefined,
        qsRank: qs?.rank,
        qsRankNumber: qs?.rankNumber,
        qsYear: qs?.year,
        qsSource: qs?.source,
        theRank: the?.rank,
        theRankNumber: the?.rankNumber,
        theYear: the?.year,
        theSource: the?.source,
        verifiedAt: provider.verification.lastVerifiedAt,
        catalogSummary: {
          kind: 'university',
          teachingLanguageLocations: languageLocations(
            [countryID],
            explicitLanguages(provider, provider.verification),
            countries,
          ),
          verificationStatus: provider.verification.status,
          destinations: [],
          destinationsComplete: false,
          providerCountries: provider.country ? [provider.country] : [],
        },
        catalog: {
          kind: 'provider',
          verification: provider.verification,
          providers: [provider],
          destinations: [],
          admissions: opportunities
            .filter(
              (opportunity) =>
                opportunity.kind === 'admission' &&
                [opportunity.primaryProvider, ...(opportunity.additionalProviders ?? [])].includes(
                  provider.id,
                ),
            )
            .map(link),
        },
      };
      return { schemaVersion: 1, provider, providers: [provider], card };
    });
  const listings = [...details, ...universities];
  const version = createHash('sha256')
    .update(JSON.stringify([...listings, ...courses]))
    .digest('hex')
    .slice(0, 16);
  const index = {
    schemaVersion: 1,
    version,
    entries: listings.map((detail) => {
      const { catalog: _catalog, ...card } = detail.card;
      return {
        id: card.id,
        detailPath: `/assets/catalog/v1/${version}/${card.id}.json`,
        card: { ...card, requirements: [] },
      };
    }),
  };
  // Validate everything before replacing the last usable publication.
  await mkdir(dirname(output), { recursive: true });
  const staging = await mkdtemp(output + '-');
  try {
    await mkdir(join(staging, 'v1', version), { recursive: true });
    await writeFile(join(staging, 'v1/discovery.json'), JSON.stringify(index) + '\n');
    for (const detail of listings)
      await writeFile(
        join(staging, 'v1', version, detail.card.id + '.json'),
        JSON.stringify({ ...detail, version }) + '\n',
      );
    if (courses.length) {
      const directory = join(staging, 'v1', version, 'programs');
      await mkdir(directory);
      for (const program of courses)
        await writeFile(
          join(directory, program.id + '.json'),
          JSON.stringify({ schemaVersion: 1, version, program }) + '\n',
        );
    }
    await replacePublication(staging, output);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export async function replacePublication(staging: string, output: string) {
  const previous = staging + '-previous';
  const exists = (await readdir(dirname(output))).includes(basename(output));
  if (exists) await rename(output, previous);
  try {
    await rename(staging, output);
  } catch (error) {
    if (exists) await rename(previous, output);
    throw error;
  }
  if (exists) await rm(previous, { recursive: true });
}

if (import.meta.main) await buildCatalog(process.argv[2], process.argv[3]);
