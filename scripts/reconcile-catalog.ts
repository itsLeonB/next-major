import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { z } from 'zod';

const listing = z.looseObject({
  id: z.string().min(1),
  name: z.string(),
  type: z.string(),
  country: z.string(),
  url: z.string(),
});
const history = z.looseObject({ id: z.string().min(1), name: z.string() });
const sources = {
  listings: ['programs.json', z.array(listing)],
  universities: ['universities.json', z.array(listing)],
  countries: ['countries.json', z.record(z.string(), z.unknown())],
  calendar: [
    'calendar_events.json',
    z.array(
      z.looseObject({
        id: z.string(),
        programId: z.string(),
        kind: z.string(),
        sourceUrl: z.string(),
      }),
    ),
  ],
  scholarshipSources: [
    'scholarship_sources.json',
    z.array(z.looseObject({ programId: z.string(), urls: z.array(z.string()) })),
  ],
  universitySources: [
    'university_sources.json',
    z.looseObject({ sources: z.array(z.looseObject({ id: z.string(), officialUrl: z.string() })) }),
  ],
  previousListings: ['programs_v7.json', z.array(listing)],
  research: [
    'programs_research.json',
    z.looseObject({
      programs: z.array(history),
      alternative_programs: z.array(history),
      extra_universities: z.array(history),
      institution_logos: z.record(z.string(), z.unknown()),
    }),
  ],
  calendarFindings: ['scholarship_calendar_findings.json', z.record(z.string(), z.unknown())],
  catalogMetadata: ['catalog_meta.json', z.record(z.string(), z.unknown())],
} as const;

type RecordValue = Record<string, unknown>;
type InventoryRecord = {
  key: string;
  id: string;
  location: string;
  digest: string;
  urls: string[];
};
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function urls(value: unknown): string[] {
  if (typeof value === 'string') return /^https?:\/\//.test(value) ? [value] : [];
  if (!value || typeof value !== 'object') return [];
  return [...new Set(Object.values(value).flatMap(urls))].sort();
}

export async function inventory(assets: string) {
  const documents: Record<string, unknown> = {};
  const inputs: { file: string; digest: string }[] = [];
  for (const [group, [file, schema]] of Object.entries(sources)) {
    const text = await readFile(join(assets, file), 'utf8');
    documents[group] = schema.parse(JSON.parse(text));
    inputs.push({ file, digest: digest(text) });
  }
  const active = documents.listings as z.infer<typeof listing>[];
  const activeIds = new Set(active.map((row) => row.id));
  const groups: Record<
    string,
    { records: InventoryRecord[]; overlappingActiveIds: string[]; historyOnlyIds: string[] }
  > = {};
  const duplicates: { group: string; id: string; count: number }[] = [];
  const missingReferences: { source: string; target: string }[] = [];
  const ambiguousRelationships: { source: string; candidates: string[]; reason: string }[] = [];
  function add(group: string, rows: { id: string; value: unknown; location: string }[]) {
    groups[group] = {
      records: rows.map((row) => ({
        key: `${group}:${row.id}`,
        id: row.id,
        location: row.location,
        digest: digest(JSON.stringify(row.value)),
        urls: urls(row.value),
      })),
      overlappingActiveIds: [
        ...new Set(rows.map((row) => row.id).filter((id) => activeIds.has(id))),
      ].sort(),
      historyOnlyIds: ['research', 'previousListings'].includes(group)
        ? [...new Set(rows.map((row) => row.id).filter((id) => !activeIds.has(id)))].sort()
        : [],
    };
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
    for (const [id, count] of counts) if (count > 1) duplicates.push({ group, id, count });
  }
  for (const [group, document] of Object.entries(documents)) {
    const file = sources[group as keyof typeof sources][0];
    if (['research', 'universitySources'].includes(group)) {
      const doc = document as RecordValue;
      const fields =
        group === 'research'
          ? ['programs', 'alternative_programs', 'extra_universities']
          : ['sources'];
      add(
        group,
        fields.flatMap((field) =>
          (doc[field] as RecordValue[]).map((value, index) => ({
            id: String(value.id),
            value,
            location: `${file}#/${field}/${index}`,
          })),
        ),
      );
      const metadata = Object.fromEntries(
        Object.entries(doc).filter(([key]) => !fields.includes(key)),
      );
      add(`${group}Metadata`, [{ id: 'document', value: metadata, location: `${file}#` }]);
    } else if (Array.isArray(document)) {
      add(
        group,
        document.map((value: RecordValue, index) => ({
          id: String(value.id ?? value.programId),
          value,
          location: `${file}#/${index}`,
        })),
      );
    } else if (group === 'countries') {
      add(
        group,
        Object.entries(document as RecordValue).map(([id, value]) => ({
          id,
          value,
          location: `${file}#/${id}`,
        })),
      );
    } else {
      add(group, [{ id: 'document', value: document, location: `${file}#` }]);
    }
  }
  function reference(source: string, target: string, exists: boolean) {
    if (!exists) missingReferences.push({ source, target });
  }
  for (const group of ['listings', 'universities'] as const) {
    for (const row of documents[group] as z.infer<typeof listing>[]) {
      reference(
        `${group}:${row.id}`,
        `countries:${row.country}`,
        Object.hasOwn(documents.countries as object, row.country),
      );
      if (group === 'universities') {
        reference(`${group}:${row.id}`, `listings:${row.id}`, activeIds.has(row.id));
        const current = active.find((listing) => listing.id === row.id);
        if (current && !isDeepStrictEqual(current, row))
          ambiguousRelationships.push({
            source: `${group}:${row.id}`,
            candidates: [`listings:${row.id}`],
            reason: 'University profile differs from the active listing with the same ID',
          });
      }
    }
  }
  for (const group of ['calendar', 'scholarshipSources', 'universitySources']) {
    const rows =
      group === 'universitySources'
        ? (documents[group] as { sources: RecordValue[] }).sources
        : (documents[group] as RecordValue[]);
    for (const row of rows) {
      const id = String(row.programId ?? row.id);
      const source = `${group}:${row.id ?? row.programId}`;
      reference(source, `listings:${id}`, activeIds.has(id));
      if (group === 'calendar')
        ambiguousRelationships.push({
          source,
          candidates: activeIds.has(id) ? [`listings:${id}`] : [],
          reason: `${row.kind}: legacy listing reference does not identify a confirmed Application Round or Milestone; review required`,
        });
    }
  }
  for (const group of ['listings', 'previousListings', 'research']) {
    for (const record of groups[group]!.records) {
      const matches = active
        .filter((row) => row.id !== record.id && record.urls.includes(row.url))
        .map((row) => `listings:${row.id}`);
      if (matches.length)
        ambiguousRelationships.push({
          source: record.key,
          candidates: matches,
          reason:
            'Shared website is a review lead, not proof of identity or a Provider relationship',
        });
    }
  }
  return {
    version: 1,
    inputs,
    baseline: {
      universities: active.filter((row) => row.type === 'university').length,
      scholarships: active.filter((row) => row.type === 'scholarship').length,
      distinctListingIds: activeIds.size,
    },
    inventory: groups,
    issues: { duplicates, missingReferences, ambiguousRelationships },
  };
}

const identity = z.string().trim().min(1);
const ledgerSchema = z.object({
  targets: z.array(identity),
  mappings: z.array(
    z.object({
      sources: z.array(identity).min(1),
      targets: z.array(identity).min(1),
      reason: identity,
    }),
  ),
  exceptions: z.array(z.object({ source: identity, reason: identity })),
});

function reconcile(
  report: Awaited<ReturnType<typeof inventory>>,
  ledger: z.infer<typeof ledgerSchema>,
) {
  const records = Object.values(report.inventory).flatMap((group) => group.records);
  const sourceIds = new Set(records.map((row) => row.key));
  const targets = new Set(ledger.targets);
  const errors: string[] = [];
  const explained = new Set<string>();
  const destinationSources = new Map<string, Set<string>>();
  if (targets.size !== ledger.targets.length) errors.push('Duplicate target IDs');
  for (const mapping of ledger.mappings) {
    if (
      new Set(mapping.sources).size !== mapping.sources.length ||
      new Set(mapping.targets).size !== mapping.targets.length
    )
      errors.push('Duplicate ID within mapping');
    for (const source of mapping.sources) {
      if (!sourceIds.has(source)) errors.push(`Unknown source: ${source}`);
      if (explained.has(source))
        errors.push(`Source has multiple decisions: ${source}; combine its targets in one mapping`);
      explained.add(source);
    }
    for (const target of mapping.targets) {
      if (!targets.has(target)) errors.push(`Missing target: ${target}`);
      const origins = destinationSources.get(target) ?? new Set<string>();
      for (const source of mapping.sources) origins.add(source);
      destinationSources.set(target, origins);
    }
  }
  for (const exception of ledger.exceptions) {
    if (!sourceIds.has(exception.source))
      errors.push(`Unknown exception source: ${exception.source}`);
    if (explained.has(exception.source))
      errors.push(`Source has multiple decisions: ${exception.source}`);
    explained.add(exception.source);
  }
  // Only active listing IDs can carry over by identity; evidence needs an explicit decision.
  const unchanged: string[] = [];
  for (const { id, key } of report.inventory.listings!.records) {
    if (explained.has(key) || !targets.has(id)) continue;
    unchanged.push(key);
    explained.add(key);
    destinationSources.get(id)?.add(key);
  }
  return {
    targets: ledger.targets,
    mappings: ledger.mappings,
    unchanged,
    splits: ledger.mappings.filter((mapping) => mapping.targets.length > 1),
    merges: ledger.mappings.filter((mapping) => mapping.sources.length > 1),
    mergedTargets: [...destinationSources]
      .filter(([, origins]) => origins.size > 1)
      .map(([target, origins]) => ({ target, sources: [...origins] })),
    rewrittenIds: ledger.mappings.filter(
      (mapping) =>
        mapping.sources.length === 1 &&
        mapping.targets.length === 1 &&
        !mapping.sources[0]!.endsWith(`:${mapping.targets[0]}`),
    ),
    exceptions: ledger.exceptions,
    unexplainedLoss: records.filter((row) => !explained.has(row.key)).map((row) => row.key),
    errors,
  };
}

if (import.meta.main) {
  try {
    const { values } = parseArgs({
      options: {
        assets: { type: 'string', default: 'docs/research/catalog-archive' },
        ledger: { type: 'string' },
      },
    });
    const report = await inventory(values.assets!);
    const reconciliation = values.ledger
      ? reconcile(report, ledgerSchema.parse(JSON.parse(await readFile(values.ledger, 'utf8'))))
      : null;
    console.log(JSON.stringify({ ...report, reconciliation }, null, 2));
    if (
      report.issues.duplicates.length ||
      report.issues.missingReferences.length ||
      reconciliation?.unexplainedLoss.length ||
      reconciliation?.errors.length
    )
      process.exitCode = 2;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
