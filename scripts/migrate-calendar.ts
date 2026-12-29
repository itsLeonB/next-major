import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { stringify } from 'yaml';
import { z } from 'zod';
import { calendarSource } from '../src/features/calendar/calendar-source';
import { roundRecord } from '../src/features/catalog/yaml-source';
import { sourceID } from '../src/features/catalog/source';
import { readCatalog } from './build-catalog';
import { inventory } from './reconcile-catalog';

// Pin each decision to the exact official rows reviewed together, including notes and URLs.
// A matching programId, year or official label alone does not establish a Round.
const calls: Record<string, { id: string; name: string; window?: string; digest: string }> = {
  lpdp: {
    id: '2026-2',
    name: 'LPDP 2026 second round',
    window: 'lpdp-round2-2026',
    digest: 'c5b73db7f29e998e56ac5b8d9e83a05ee88f4fc88e1b94c5c4321c503cf39fdb',
  },
  'kip-kuliah': {
    id: '2026',
    name: 'KIP Kuliah 2026',
    digest: 'c8ea93f0ee4c4c4d695b9097b0759cf48b04478803afd802f4cda8f732a25d45',
  },
  'beasiswa-unggulan': {
    id: '2026',
    name: 'Beasiswa Unggulan 2026',
    window: 'unggulan-2026',
    digest: 'dbe1dc79e34295e2f98ec916f9e58bef3aa66bafa6990e5b3f563814258d6fbe',
  },
  'baznas-cendekia': {
    id: '2026',
    name: 'Cendekia BAZNAS 2026',
    window: 'baznas-2026',
    digest: 'c754593052f73eccece3ae7c39b2e9f2ad7ed84d5c6fd58636e5fc650d875dbe',
  },
  'tanoto-teladan': {
    id: '2027',
    name: 'TELADAN 2027',
    window: 'teladan-2027',
    digest: '827c0a92a0e5314688862b267ab7493bf4d4d15b7a7d475fee6cc87e2a3c2c2e',
  },
  'eth-esop': {
    id: '2027',
    name: 'ETH ESOP 2027 entry',
    window: 'eth-esop-hs27',
    digest: '8e3d2c072a4e768da08f3ee61960a0ab7c662c28fd8ce84418f83b0d7323faf3',
  },
  eiffel: {
    id: '2027',
    name: 'Eiffel 2027',
    digest: '7a795dc5e60af9830ec100570ac8d3a05241720943d16b1b17b3c756b8b6004b',
  },
  'si-global-professionals': {
    id: '2027',
    name: 'SI Global Professionals 2027',
    window: 'si-scholarship-2027',
    digest: 'a1594cfa5e9468d52f0baa8e9ecd340b89120566e441c4fb7aa1cd50e09f3f5d',
  },
  manaaki: {
    id: '2027',
    name: 'Manaaki 2027 portal',
    window: 'manaaki-2027',
    digest: '70c1db47ee9b6293150cb863474c865b9e11d6ed4666c11ed14a502656e2043d',
  },
  'taiwan-icdf': {
    id: '2027',
    name: 'TaiwanICDF 2027',
    window: 'taiwan-icdf-2027',
    digest: '373d364eec2969c015a315a89c7008ff559765ce3284b724c26822ba5ecebef6',
  },
};

const {
  values: { assets, catalog, report },
} = parseArgs({
  options: {
    assets: { type: 'string', default: 'docs/research/catalog-archive' },
    catalog: { type: 'string', default: 'assets/catalog' },
    report: { type: 'string', default: 'docs/research/catalog-archive/reports/calendar.json' },
  },
});
const json = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(join(assets, path), 'utf8'));
const { opportunities, providers } = await readCatalog(catalog);
const scholarships = z
  .object({
    mappings: z.array(z.object({ source: sourceID, target: sourceID, provider: sourceID })),
  })
  .parse(await json('reports/scholarships.json'));
const universities = z
  .object({ mappings: z.array(z.object({ target: sourceID, sources: z.array(z.string()) })) })
  .parse(await json('reports/universities.json'));
const { inputs, inventory: groups, issues } = await inventory(assets);
if (issues.duplicates.length)
  throw new Error(`Duplicate legacy identities: ${JSON.stringify(issues.duplicates)}`);
const links = new Map(
  scholarships.mappings
    .filter((link) =>
      opportunities.some(
        (item) =>
          item.kind === 'scholarship' &&
          item.id === link.target &&
          item.primaryProvider === link.provider,
      ),
    )
    .map((mapping) => [mapping.source, mapping]),
);
const university = (id: string) =>
  universities.mappings.find(
    (row) =>
      row.sources.includes(`universitySources:${id}`) && providers.get(row.target)?.university,
  )?.target;
const admissions = opportunities.flatMap((item) =>
  item.kind === 'scholarship'
    ? (item.relatedAdmissions ?? []).map((admission) => ({
        target: item.id,
        admission,
        provider: opportunities.find((record) => record.id === admission)!.primaryProvider,
      }))
    : [],
);
const research = [
  'previousListings',
  'research',
  'scholarshipSources',
  'universitySources',
].flatMap((group) =>
  groups[group]!.records.map((row) => {
    const source = row.key;
    const link = group === 'universitySources' ? undefined : links.get(row.id);
    if (link) return { source, target: link.target, provider: link.provider };
    if (source === 'research:nus-international')
      return {
        source,
        provider: university('uni-national-university-singapore-nus'),
        review: 'Research only; no migrated Scholarship or Admission.',
      };
    const provider = university(source === 'research:ntu' ? 'ntu-university' : row.id);
    return provider ? { source, provider } : { source, review: 'Unresolved migrated identity.' };
  }),
);
const {
  programs: _programs,
  alternative_programs: _alternatives,
  ...researchMetadata
} = z
  .looseObject({
    programs: z.array(z.unknown()),
    alternative_programs: z.array(z.unknown()),
  })
  .parse(await json('programs_research.json'));
const sources = z
  .array(z.object({ programId: sourceID, urls: z.array(z.string()), checkedAt: z.iso.date() }))
  .parse(await json('scholarship_sources.json'));
const raw = z.array(z.unknown()).parse(await json('calendar_events.json'));
const events = calendarSource.array().parse(raw);
const converted = new Map<string, string>();
const writes = new Map<string, string>();
for (const [source, call] of Object.entries(calls)) {
  const link = links.get(source);
  const rows = events.filter((event) => event.programId === source && event.kind === 'official');
  const evidence = raw.filter((_, i) => rows.includes(events[i]!));
  const path = join(catalog, 'scholarships', source, 'rounds', call.id + '.yaml');
  const exists = opportunities.some(
    (item) =>
      item.kind === 'scholarship' &&
      item.id === source &&
      item.rounds?.some((round) => round.id === call.id),
  );
  if (
    !link ||
    link.target !== source ||
    createHash('sha256').update(JSON.stringify(evidence)).digest('hex') !== call.digest ||
    !rows.every((row) =>
      sources.some(
        (s) =>
          s.programId === source && s.checkedAt === row.checkedAt && s.urls.includes(row.sourceUrl),
      ),
    )
  ) {
    if (exists) throw new Error(`Review unsupported existing Round before migration: ${path}`);
    continue;
  }
  const sourceUrls = [...new Set(rows.map((row) => row.sourceUrl))];
  const round: z.input<typeof roundRecord> = {
    name: call.name,
    officialExistenceSources: sourceUrls,
    verification: {
      status: 'confirmed',
      sourceUrls,
      officialSourceUrls: sourceUrls,
      lastCheckedAt: rows[0]!.checkedAt,
    },
    milestones: [],
  };
  for (const row of rows) {
    const name = row.title.en;
    if (!row.end) round.milestones!.push({ name, date: row.start });
    else {
      const snbt = row.id === 'kip-snbt-2026';
      const start = snbt
        ? { date: row.start!, time: '15:30', timeZone: 'Asia/Jakarta' }
        : row.start!;
      const end = snbt
        ? { date: row.end, time: '14:30', timeZone: 'Asia/Jakarta' }
        : row.id === 'si-scholarship-2027'
          ? { date: row.end, time: '14:59', timeZone: 'CET' }
          : row.end;
      round.milestones!.push({ name, period: { start, end } });
      if (row.id === call.window) round.applicationWindow = { opens: start, closes: end };
    }
    converted.set(row.id, call.id);
  }
  roundRecord.parse(round);
  const yaml = stringify(round, { aliasDuplicateObjects: false });
  if (exists) {
    if (!(await Bun.file(path).exists()) || (await readFile(path, 'utf8')) !== yaml)
      throw new Error(`Review existing Round before migration: ${path}`);
  } else writes.set(path, yaml);
}
const findings = z
  .looseObject({ factualCorrections: z.array(z.string()) })
  .parse(await json('scholarship_calendar_findings.json'));
const correctionSources: Record<string, string> = {
  LPDP: 'lpdp',
  StipendiumHungaricum: 'stipendium-hungaricum',
  SIJanuary: 'si-global-professionals',
  Eiffel: 'eiffel',
  TaiwanICDF: 'taiwan-icdf',
  Manaaki: 'manaaki',
  KIP: 'kip-kuliah',
  ETHESOP: 'eth-esop',
  Gates: 'gates-cambridge',
  Djarum: 'djarum-plus',
  SINGA: 'singa',
  Swiss: 'swiss-excellence',
};
const corrections = findings.factualCorrections.map((note, index) => {
  const source = Object.entries(correctionSources).find(([prefix]) => note.startsWith(prefix))?.[1];
  const link = source && links.get(source);
  return link
    ? { index, target: link.target, provider: link.provider }
    : { index, review: 'Unresolved Scholarship; retain as research only.' };
});
const result = {
  version: 1,
  inputs,
  admissions,
  research,
  researchMetadata,
  findings,
  corrections,
  institutionLogos: { ntu: university('ntu-university'), tokyo: university('tokyo-university') },
  previousUniversities: z
    .array(z.looseObject({ type: z.string() }))
    .parse(await json('programs_v7.json'))
    .filter((row) => row.type === 'university'),
  events: events.map((record, index) => {
    const link = links.get(record.programId);
    const round = converted.get(record.id);
    const review = !link
      ? 'Unresolved Scholarship'
      : record.kind === 'reference'
        ? 'Estimate from prior years; no confirmed Round.'
        : 'Review changed or unsupported official evidence.';
    return {
      target: link?.target,
      provider: link?.provider,
      ...(round ? { round } : { review }),
      record: raw[index],
    };
  }),
};
for (const [path, yaml] of writes) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, yaml, { flag: 'wx' });
}
await mkdir(dirname(report), { recursive: true });
await writeFile(report, JSON.stringify(result, null, 2) + '\n');
