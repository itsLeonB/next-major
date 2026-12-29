import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { parse, stringify } from 'yaml';
import { z } from 'zod';
import { opportunitySource, type OpportunitySource } from '../src/features/catalog/source';
import { providerRecord } from '../src/features/catalog/yaml-source';

const hash = (text: string) => createHash('sha256').update(text).digest('hex');
function urls(value: unknown): string[] {
  if (typeof value === 'string') return value.startsWith('https://') ? [value] : [];
  if (!value || typeof value !== 'object') return [];
  return Object.values(value).flatMap(urls);
}
const unique = (values: string[]) => [...new Set(values)].sort();

export async function migrateUniversities(
  assets = 'docs/research/catalog-archive',
  catalog = 'assets/catalog',
  reportPath = 'docs/research/catalog-archive/reports/universities.json',
) {
  const inputs: { file: string; digest: string }[] = [];
  async function document(file: string) {
    const text = await readFile(join(assets, file), 'utf8');
    inputs.push({ file, digest: hash(text) });
    return JSON.parse(text);
  }
  const profiles = z.array(opportunitySource).parse(await document('universities.json'));
  const listings = z
    .array(opportunitySource)
    .parse(await document('programs.json'))
    .filter((row) => row.type === 'university');
  const evidence = z
    .looseObject({ sources: z.array(z.looseObject({ id: z.string() })) })
    .parse(await document('university_sources.json'));
  const { sources, ...sourceMetadata } = evidence;
  const directory = join(catalog, 'providers');
  await mkdir(directory, { recursive: true });
  const existingFiles = await readdir(directory);
  const existing = new Map<string, z.infer<typeof providerRecord>>();
  for (const file of existingFiles.filter((file) => /\.ya?ml$/.test(file)))
    existing.set(
      file.replace(/\.ya?ml$/, ''),
      providerRecord.parse(parse(await readFile(join(directory, file), 'utf8'))),
    );
  if (new Set(profiles.map((row) => row.id)).size !== profiles.length)
    throw new Error('Duplicate University profile IDs require review before conversion');
  const groups = new Map<string, OpportunitySource[]>();
  for (const profile of [...profiles].sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
    if (profile.type !== 'university') throw new Error(`Not a University: ${profile.id}`);
    // A shared website alone is not proof of identity; ROR identifies the institution.
    const identity = profile.ror ?? profile.id;
    const group = groups.get(identity) ?? [];
    group.push(profile);
    groups.set(identity, group);
  }
  const mappings = [];
  const writes = [];
  const explained = new Set<string>();
  for (const group of groups.values()) {
    const canonical =
      group.find((row) => existing.has(row.id)) ??
      group.find((row) => listings.some((listing) => listing.id === row.id)) ??
      group[0]!;
    const target = canonical.id;
    const prior = existing.get(target);
    if (prior && (!prior.university || prior.name !== canonical.name))
      throw new Error(`Provider identity collision: ${target}`);
    const ids = new Set(group.map((row) => row.id));
    const active = listings.filter((row) => ids.has(row.id));
    const sourceRows = sources.filter((row) => ids.has(row.id));
    const origins = [
      ...group.map((row) => ({
        key: `universities:${row.id}`,
        value: row,
        location: `universities.json#/${profiles.findIndex((item) => item.id === row.id)}`,
      })),
      ...active.map((row) => ({
        key: `listings:${row.id}`,
        value: row,
        location: `programs.json#id=${row.id}`,
      })),
      ...sourceRows.map((row) => ({
        key: `universitySources:${row.id}`,
        value: row,
        location: `university_sources.json#/sources/${sources.indexOf(row)}`,
      })),
    ];
    for (const origin of origins) explained.add(origin.key);
    const reviewGaps = [
      'Imported evidence has not been rechecked; conversion is not official verification.',
    ];
    if (!sourceRows.length) reviewGaps.push('No University source record.');
    const differences: {
      source: string;
      field: string;
      retained: unknown;
      alternative: unknown;
    }[] = [];
    for (const row of [...group, ...active]) {
      for (const field of [
        'name',
        'url',
        'country',
        'city',
        'logo',
        'en',
        'qsRank',
        'qsRankNumber',
        'qsYear',
        'qsSource',
        'theRank',
        'theRankNumber',
        'theYear',
        'theSource',
      ] as const) {
        if (!isDeepStrictEqual(row[field], canonical[field]))
          differences.push({
            source: row.id,
            field,
            retained: canonical[field] ?? null,
            alternative: row[field] ?? null,
          });
      }
    }
    for (const row of sourceRows) {
      for (const [sourceField, field] of [
        ['officialUrl', 'url'],
        ['name', 'name'],
        ['ror', 'ror'],
        ['qsRank', 'qsRank'],
        ['theRank', 'theRank'],
        ['qsYear', 'qsYear'],
        ['theYear', 'theYear'],
        ['qsSource', 'qsSource'],
        ['theSource', 'theSource'],
      ] as const) {
        if (
          row[sourceField] !== undefined &&
          !isDeepStrictEqual(row[sourceField], canonical[field])
        )
          differences.push({
            source: `universitySources:${row.id}`,
            field,
            retained: canonical[field] ?? null,
            alternative: row[sourceField],
          });
      }
    }
    if (differences.length)
      reviewGaps.push(
        'Source values differ; retained the canonical profile and recorded alternatives for human review.',
      );
    const rankings = (['qs', 'the'] as const).flatMap((system) =>
      canonical[`${system}Rank`]
        ? [
            {
              system,
              rank: canonical[`${system}Rank`]!,
              rankNumber: canonical[`${system}RankNumber`]!,
              year: canonical[`${system}Year`]!,
              source: canonical[`${system}Source`]!,
            },
          ]
        : [],
    );
    const sourceUrls = unique([
      ...group.flatMap(urls),
      ...active.flatMap(urls),
      ...sourceRows.flatMap(urls),
      ...urls(sourceMetadata),
      ...(prior?.verification.sourceUrls ?? []),
    ]);
    const record = providerRecord.parse({
      name: canonical.name,
      website: canonical.url,
      country: canonical.country,
      logo: canonical.logo,
      description: canonical.en.summary,
      university: { city: canonical.city, rankings },
      verification: {
        ...(prior?.verification ?? { status: 'unconfirmed' }),
        sourceUrls,
        officialSourceUrls: unique([
          ...(prior?.verification.officialSourceUrls ?? []),
          ...group.map((row) => row.url),
          ...sourceRows.flatMap((row) =>
            typeof row.officialUrl === 'string' ? [row.officialUrl] : [],
          ),
        ]),
      },
    });
    if (prior) {
      // Only unconfirmed stubs can acquire missing facts from the archive.
      const incomplete = prior.verification.status === 'unconfirmed';
      for (const field of ['website', 'country', 'logo', 'description'] as const) {
        if ((!incomplete || prior[field] !== undefined) && prior[field] !== record[field])
          throw new Error(`Review existing Provider ${target}: ${field} differs`);
      }
      for (const field of ['city', 'rankings'] as const) {
        if (
          (!incomplete || prior.university?.[field] !== undefined) &&
          !isDeepStrictEqual(prior.university?.[field], record.university?.[field])
        )
          throw new Error(`Review existing Provider ${target}: ${field} differs`);
      }
    }
    writes.push({ path: join(directory, `${target}.yaml`), record });
    mappings.push({
      target,
      sources: origins.map((origin) => origin.key),
      reason:
        group.length > 1
          ? 'Merged profiles with the same ROR institution ID; retained every source and differing value.'
          : 'University profile becomes a Provider, not an Admission Opportunity.',
      records: origins.map(({ key, value, location }) => ({
        key,
        location,
        digest: hash(JSON.stringify(value)),
      })),
      legacyEvidence: group.map((row) => ({
        id: row.id,
        verifiedAt: row.verifiedAt,
        checkedAt: row.checkedAt,
        ror: row.ror,
        logoUrl: row.logoUrl,
        rankingAliases: row.rankingAliases,
      })),
      sourceEvidence: sourceRows,
      differences,
      reviewGaps,
    });
  }
  const unexplainedSources = [
    ...profiles.map((row) => `universities:${row.id}`),
    ...listings.map((row) => `listings:${row.id}`),
    ...sources.map((row) => `universitySources:${row.id}`),
  ].filter((key) => !explained.has(key));
  if (unexplainedSources.length)
    throw new Error(`Unexplained University sources: ${unexplainedSources.join(', ')}`);
  const report = {
    version: 1,
    inputs,
    counts: {
      profiles: profiles.length,
      providers: writes.length,
      mergedProfiles: profiles.length - writes.length,
    },
    sourceMetadata,
    mappings,
    unexplainedSources,
  };
  // Validate the complete conversion before writing any Provider or report.
  for (const { path, record } of writes) await writeFile(path, stringify(record, { lineWidth: 0 }));
  await mkdir(dirname(reportPath), { recursive: true });
  await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
  return report;
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      assets: { type: 'string' },
      catalog: { type: 'string' },
      report: { type: 'string' },
    },
  });
  await migrateUniversities(values.assets, values.catalog, values.report);
}
