import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { parse, stringify } from 'yaml';
import { z } from 'zod';
import { opportunitySource, sourceID } from '../src/features/catalog/source';
import { providerRecord, scholarshipRecord } from '../src/features/catalog/yaml-source';

// These identity decisions use the legacy names and application instructions, not new research.
const decisions: Record<
  string,
  {
    provider: string;
    providerSource?: string;
    university?: string;
    method?: 'automatic-consideration' | 'separate-application' | 'nomination';
    target?: string;
  }
> = {
  mext: { provider: 'mext-provider', method: 'nomination' },
  'australia-awards': { provider: 'australian-government' },
  'melbourne-research': {
    provider: 'melbourne-university',
    university: 'melbourne-university',
    method: 'automatic-consideration',
  },
  chevening: { provider: 'fcdo' },
  clarendon: {
    provider: 'oxford-university',
    university: 'oxford-university',
    method: 'automatic-consideration',
  },
  gks: { provider: 'niied' },
  'daad-epos': { provider: 'daad' },
  'tokyo-fellowship': { provider: 'tokyo-university', university: 'tokyo-university' },
  lpdp: { provider: 'lpdp-provider' },
  'kip-kuliah': { provider: 'kemdiktisaintek' },
  'beasiswa-unggulan': { provider: 'kemendikdasmen' },
  'baznas-cendekia': { provider: 'baznas' },
  'tanoto-teladan': { provider: 'tanoto-foundation' },
  'djarum-plus': { provider: 'djarum-foundation' },
  'fulbright-masters': { provider: 'aminef' },
  'fulbright-phd': { provider: 'aminef' },
  'erasmus-mundus': { provider: 'erasmus-plus' },
  eiffel: { provider: 'campus-france', method: 'nomination' },
  'si-global-professionals': { provider: 'swedish-institute', method: 'separate-application' },
  'stipendium-hungaricum': { provider: 'tempus-public-foundation' },
  turkiye: { provider: 'turkiye-scholarships' },
  'taiwan-moe': { provider: 'taiwan-ministry-education', method: 'separate-application' },
  'taiwan-icdf': { provider: 'taiwan-icdf-provider', method: 'separate-application' },
  csc: { provider: 'china-scholarship-council', target: 'chinese-government-scholarship' },
  'gates-cambridge': {
    provider: 'uni-university-cambridge',
    university: 'uni-university-cambridge',
  },
  'knight-hennessy': {
    provider: 'uni-stanford-university',
    university: 'uni-stanford-university',
    method: 'separate-application',
  },
  schwarzman: { provider: 'uni-tsinghua-university', university: 'uni-tsinghua-university' },
  yenching: { provider: 'uni-peking-university', university: 'uni-peking-university' },
  singa: {
    provider: 'astar',
    providerSource:
      'https://www.a-star.edu.sg/scholarships/for-graduate-studies/singapore-international-graduate-award-singa',
  },
  'adb-jsp': { provider: 'asian-development-bank' },
  manaaki: { provider: 'education-new-zealand' },
  'kaist-undergraduate': { provider: 'uni-kaist', university: 'uni-kaist' },
  'swiss-excellence': { provider: 'swiss-confederation' },
  'goi-ies': { provider: 'higher-education-authority', method: 'separate-application' },
  'eth-esop': { provider: 'uni-eth-zurich', university: 'uni-eth-zurich' },
};
const historicalRows = z.array(z.looseObject({ id: sourceID, name: z.string().min(1) }));

async function existing(path: string): Promise<unknown | undefined> {
  try {
    return parse(await readFile(path, 'utf8'), { uniqueKeys: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw error;
  }
}

export async function migrateScholarships(
  assets = 'docs/research/catalog-archive',
  catalog = 'assets/catalog',
  reportPath = 'docs/research/catalog-archive/reports/scholarships.json',
) {
  const inputs: { file: string; digest: string }[] = [];
  async function json(file: string): Promise<unknown> {
    const text = await readFile(join(assets, file), 'utf8');
    inputs.push({ file, digest: createHash('sha256').update(text).digest('hex') });
    return JSON.parse(text);
  }
  const listings = z
    .array(opportunitySource)
    .parse(await json('programs.json'))
    .filter((row) => row.type === 'scholarship');
  const universities = z.array(opportunitySource).parse(await json('universities.json'));
  const previous = historicalRows
    .parse(await json('programs_v7.json'))
    .filter((row) => row.type === 'scholarship');
  const research = z
    .looseObject({
      programs: historicalRows,
      alternative_programs: historicalRows,
      checked_on: z.iso.date(),
    })
    .parse(await json('programs_research.json'));
  const sourceRows = z
    .array(
      z.looseObject({
        programId: sourceID,
        urls: z.array(z.url()),
        checkedAt: z.iso.date().optional(),
      }),
    )
    .parse(await json('scholarship_sources.json'));
  const history = [
    ...listings.map((record) => ({ source: `listings:${record.id}`, record })),
    ...previous.map((record) => ({ source: `previousListings:${record.id}`, record })),
    ...[...research.programs, ...research.alternative_programs].map((record) => ({
      source: `research:${record.id}`,
      record,
    })),
    ...sourceRows.map((record) => ({ source: `scholarshipSources:${record.programId}`, record })),
  ];
  const ids = new Set(listings.map((row) => row.id));
  if (ids.size !== listings.length) throw new Error('Duplicate legacy scholarship IDs');
  for (const id of ids)
    if (!decisions[id]) throw new Error(`Scholarship requires an identity decision: ${id}`);
  const mappings: { source: string; target: string; provider: string; reason: string }[] = [];
  const warnings: { source: string; reason: string }[] = [];
  const requiredUniversityProviders: string[] = [];
  const writes: { path: string; value: unknown }[] = [];
  const providers = new Map<string, z.infer<typeof providerRecord>>();
  const targets = new Set<string>();
  for (const row of listings) {
    const decision = decisions[row.id]!,
      target = decision.target ?? row.id;
    if (targets.has(target)) throw new Error(`Duplicate target scholarship: ${target}`);
    targets.add(target);
    const older = [...previous, ...research.programs, ...research.alternative_programs].filter(
      (record) => record.id === row.id,
    );
    const evidence = sourceRows.filter((source) => source.programId === row.id);
    const sourceUrls = [
      ...new Set([
        row.url,
        ...(row.sourceUrls ?? []),
        ...evidence.flatMap((source) => source.urls),
        ...older.flatMap((record) =>
          [
            record.official_url,
            record.source_url,
            ...(Array.isArray(record.sourceUrls) ? record.sourceUrls : []),
          ].filter((url): url is string => typeof url === 'string'),
        ),
      ]),
    ].sort();
    const checkDates = [
      row.checkedAt,
      row.verifiedAt,
      ...evidence.map((source) => source.checkedAt),
      ...older.flatMap((record) => [record.checkedAt, record.verifiedAt, record.verified_on]),
    ]
      .filter((date): date is string => typeof date === 'string')
      .map((date) => z.iso.date().parse(date))
      .sort();
    const verifiedDates = [
      row.verifiedAt,
      ...older.flatMap((record) => [
        record.verifiedAt,
        record.source_is_official === true ? record.verified_on : undefined,
      ]),
    ]
      .filter((date): date is string => typeof date === 'string')
      .sort();
    const verification = {
      status: 'unconfirmed',
      sourceUrls,
      officialSourceUrls: [],
      ...(checkDates.length ? { lastCheckedAt: checkDates.at(-1) } : {}),
      ...(verifiedDates.length ? { lastVerifiedAt: verifiedDates.at(-1) } : {}),
    };
    const providerPath = join(catalog, 'providers', `${decision.provider}.yaml`);
    const savedProvider = await existing(providerPath);
    const university =
      decision.university &&
      universities.find((university) => university.id === decision.university);
    if (decision.university && !university)
      throw new Error(`Missing source University: ${decision.university}`);
    if (decision.university) requiredUniversityProviders.push(decision.university);
    if (!providers.has(decision.provider)) {
      const providerSource = decision.providerSource ?? row.url;
      if (!sourceUrls.includes(providerSource))
        throw new Error(`Missing Provider evidence for ${decision.provider}`);
      const provider = providerRecord.parse(
        savedProvider ??
          (university
            ? {
                name: university.name,
                website: university.url,
                country: university.country,
                university: {},
                verification: {
                  status: 'unconfirmed',
                  sourceUrls: [university.url],
                  officialSourceUrls: [],
                },
              }
            : {
                name: row.en.provider.split(' · ')[0],
                website: new URL(providerSource).origin + '/',
                verification: {
                  status: 'unconfirmed',
                  sourceUrls: [providerSource],
                  officialSourceUrls: [],
                },
              }),
      );
      providers.set(decision.provider, provider);
      if (!savedProvider) writes.push({ path: providerPath, value: provider });
    }
    const opportunityPath = join(catalog, 'scholarships', target, 'opportunity.yaml');
    const saved = await existing(opportunityPath);
    const opportunity = scholarshipRecord.parse(
      saved ?? {
        name:
          [...research.programs, ...research.alternative_programs].find(
            (record) => record.id === row.id,
          )?.name ?? row.name,
        primaryProvider: decision.provider,
        destinations: [row.country],
        destinationsComplete: false,
        ...(decision.university
          ? { eligibleUniversities: [decision.university], eligibleUniversitiesComplete: false }
          : {}),
        description: [row.en.summary, row.en.note].filter(Boolean).join(' '),
        website: row.url,
        levels: row.levels,
        funding: row.en.funding,
        applicationMethod: decision.method ?? 'unknown',
        logo: row.logo,
        verification,
      },
    );
    if (opportunity.primaryProvider !== decision.provider)
      throw new Error(`Provider identity differs for ${target}`);
    if (!saved) writes.push({ path: opportunityPath, value: opportunity });
    if (opportunity.applicationMethod === 'unknown')
      warnings.push({
        source: row.id,
        reason:
          'Consideration rule is not explicit enough to classify; retain unknown and review the archived instructions.',
      });
    if (row.country === 'international')
      warnings.push({
        source: row.id,
        reason:
          'Legacy international destination is not an exhaustive country list; do not infer destinations or nationality rules.',
      });
    mappings.push({
      source: row.id,
      target,
      provider: decision.provider,
      reason: decision.target
        ? 'Rename the legacy scholarship to avoid collision with the Commonwealth Scholarship Commission Provider csc.'
        : 'Retain this distinct source offer and its supporting history. Keep an existing curated record without a duplicate; shared Providers do not merge independent offers.',
    });
  }
  for (const record of history) {
    const id = 'id' in record.record ? String(record.record.id) : String(record.record.programId);
    if (!ids.has(id))
      warnings.push({
        source: record.source,
        reason: 'History-only lead; preserve evidence but do not infer an active offer.',
      });
  }
  const report = {
    version: 1,
    inputs,
    baseline: listings.length,
    mappings,
    rewrittenIds: mappings
      .filter((row) => row.source !== row.target)
      .map(({ source, target }) => ({ source, target })),
    splits: [],
    merges: mappings
      .map((row) => ({
        target: row.target,
        sources: history
          .filter(
            (item) =>
              item.source === `listings:${row.source}` ||
              item.source === `previousListings:${row.source}` ||
              item.source === `research:${row.source}`,
          )
          .map((item) => item.source),
      }))
      .filter((row) => row.sources.length > 1),
    requiredUniversityProviders: [...new Set(requiredUniversityProviders)].sort(),
    warnings,
    unexplainedLoss: listings
      .filter((row) => !mappings.some((mapping) => mapping.source === row.id))
      .map((row) => row.id),
    history,
  };
  for (const { path, value } of writes) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, stringify(value));
  }
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
  return report;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      assets: { type: 'string', default: 'docs/research/catalog-archive' },
      catalog: { type: 'string', default: 'assets/catalog' },
      report: {
        type: 'string',
        default: 'docs/research/catalog-archive/reports/scholarships.json',
      },
    },
  });
  const report = await migrateScholarships(values.assets, values.catalog, values.report);
  console.log(
    `Reconciled ${report.baseline} scholarship listings; ${report.unexplainedLoss.length} unexplained losses. Report: ${values.report}`,
  );
}
