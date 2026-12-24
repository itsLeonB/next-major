import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parse } from 'yaml';
import countries from '../assets/countries.json' with { type: 'json' };
import { providerRecord, scholarshipRecord, type Provider, type Scholarship } from '../src/features/catalog/yaml-source';
import { sourceID } from '../src/features/catalog/source';
import type { PublicOpportunity } from '../src/db/catalog.server';
import { staticLogo } from './catalog-assets';

async function records(directory: string) {
  return (await readdir(directory)).filter(name => /\.ya?ml$/.test(name)).sort();
}
async function yaml(path: string) { return parse(await readFile(path, 'utf8'), { uniqueKeys: true }); }

export async function buildCatalog(source = 'assets/catalog', output = 'assets/catalog/generated') {
  const providers = new Map<string, Provider>();
  for (const file of await records(join(source, 'providers'))) {
    const id = sourceID.parse(file.replace(/\.ya?ml$/, ''));
    if (providers.has(id)) throw new Error(`Duplicate Provider ID: ${id}`);
    providers.set(id, { id, ...providerRecord.parse(await yaml(join(source, 'providers', file))) });
  }
  const opportunities: Scholarship[] = [];
  for (const directory of (await readdir(join(source, 'scholarships'))).sort()) {
    const id = sourceID.parse(directory);
    if (id.startsWith('manual-')) throw new Error('Private Opportunity IDs cannot enter the Catalog');
    const path = join(source, 'scholarships', directory);
    const files = await records(path);
    if (files.length !== 1 || !/^opportunity\.ya?ml$/.test(files[0]!)) throw new Error(`Expected one Opportunity record for ${id}; duplicate IDs or unsupported Round files`);
    const record = scholarshipRecord.parse(await yaml(join(path, files[0]!)));
    const refs = [record.primaryProvider, ...(record.additionalProviders ?? [])];
    if (new Set(refs).size !== refs.length) throw new Error(`Duplicate Provider reference: ${id}`);
    for (const ref of refs) if (!providers.has(ref)) throw new Error(`Unresolved Provider: ${ref}`);
    opportunities.push({ id, ...record });
  }
  if (!opportunities.length) throw new Error('Expected at least one Scholarship');
  for (const provider of providers.values()) if (provider.country && !Object.hasOwn(countries, provider.country)) throw new Error(`Unknown Provider country: ${provider.country}`);
  for (const opportunity of opportunities) for (const country of [...opportunity.destinations, ...(opportunity.eligibleNationalities ?? [])]) if (!Object.hasOwn(countries, country)) throw new Error(`Unknown country: ${country}`);

  const version = createHash('sha256').update(JSON.stringify({ providers: [...providers.values()], opportunities })).digest('hex').slice(0, 16);
  const details = opportunities.map(opportunity => {
    const related = [opportunity.primaryProvider, ...(opportunity.additionalProviders ?? [])].map(id => providers.get(id)!);
    const countryID = opportunity.destinations[0]!;
    const country = (countries as Record<string, { en: string }>)[countryID]!.en;
    const card: PublicOpportunity = {
      id: opportunity.id, name: opportunity.name, provider: related[0]!.name, type: 'scholarship',
      countryID, country, levels: opportunity.levels,
      funding: opportunity.funding, fundingTag: opportunity.funding,
      summary: opportunity.description, cardSummary: opportunity.description,
      requirements: ['Check current eligibility and application requirements on the official website.'],
      studyType: '', url: opportunity.website, logoLabel: opportunity.name,
      logoPath: opportunity.logo ? staticLogo(opportunity.logo).path : '/assets/brand.svg',
      logoDark: undefined, note: undefined, city: undefined, rankingAliases: undefined,
      qsRank: undefined, qsRankNumber: undefined, qsYear: undefined, qsSource: undefined,
      theRank: undefined, theRankNumber: undefined, theYear: undefined, theSource: undefined,
      verifiedAt: opportunity.verification.lastVerifiedAt,
      catalog: { verification: opportunity.verification, providers: related, destinations: opportunity.destinations, eligibleNationalities: opportunity.eligibleNationalities, applicationMethod: opportunity.applicationMethod },
    };
    return { schemaVersion: 1, version, opportunity, providers: related, card };
  });
  const index = { schemaVersion: 1, version, entries: details.map(detail => {
    const { catalog: _catalog, ...card } = detail.card;
    return { id: card.id, detailPath: `/assets/catalog/v1/${version}/${card.id}.json`, card: { ...card, requirements: [] } };
  }) };
  // Validate everything before replacing the last usable publication.
  await mkdir(dirname(output), { recursive: true });
  const staging = await mkdtemp(output + '-');
  try {
    await mkdir(join(staging, 'v1', version), { recursive: true });
    await writeFile(join(staging, 'v1/discovery.json'), JSON.stringify(index) + '\n');
    for (const detail of details) await writeFile(join(staging, 'v1', version, detail.opportunity.id + '.json'), JSON.stringify(detail) + '\n');
    await rm(output, { recursive: true, force: true });
    await rename(staging, output);
  } finally { await rm(staging, { recursive: true, force: true }); }
}

if (import.meta.main) await buildCatalog(process.argv[2], process.argv[3]);
