import { expect, test } from 'bun:test';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function report(...args: string[]) {
  const run = Bun.spawnSync(['bun', 'scripts/reconcile-catalog.ts', ...args]);
  return { exit: run.exitCode, output: run.stdout.toString(), error: run.stderr.toString() };
}

test('maintainer can reproduce the legacy inventory without changing the Catalog', async () => {
  const files = (await readdir('docs/research/catalog-archive')).filter((file) =>
    file.endsWith('.json'),
  );
  expect(files).toHaveLength(10);
  for (const file of files)
    if (file !== 'countries.json') expect(await Bun.file('assets/' + file).exists()).toBe(false);
  const before = await Promise.all(
    files.map((file) => readFile(join('docs/research/catalog-archive', file), 'utf8')),
  );
  const first = report();
  expect(first.exit, first.error).toBe(0);
  const data = JSON.parse(first.output);
  expect(data.baseline).toEqual({ universities: 378, scholarships: 35, distinctListingIds: 413 });
  expect(data.inventory.countries.records).toHaveLength(51);
  expect(data.inventory.calendar.records).toHaveLength(38);
  expect(data.inventory.scholarshipSources.records).toHaveLength(27);
  expect(data.inventory.universitySources.records).toHaveLength(378);
  expect(data.inventory.previousListings.records).toHaveLength(12);
  expect(data.inventory.research.records).toHaveLength(10);
  expect(data.inventory.research.historyOnlyIds).toContain('nus-international');
  expect(data.inventory.research.overlappingActiveIds).toContain('mext');
  expect(data.issues.duplicates).toEqual([]);
  expect(data.issues.missingReferences).toEqual([]);
  expect(data.issues.ambiguousRelationships).toContainEqual(
    expect.objectContaining({ source: 'calendar:lpdp-round2-2026' }),
  );
  expect(report().output).toBe(first.output);
  expect(
    await Promise.all(
      files.map((file) => readFile(join('docs/research/catalog-archive', file), 'utf8')),
    ),
  ).toEqual(before);
});

async function withExample(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'catalog-reconciliation-'));
  const profile = (id: string) => ({
    id,
    name: id,
    type: 'scholarship',
    country: 'uk',
    url: `https://example.org/${id}`,
  });
  const documents = {
    'programs.json': [
      profile('missing'),
      profile('split'),
      profile('merge-a'),
      profile('merge-b'),
      profile('rewrite'),
      profile('retired'),
    ],
    'universities.json': [],
    'countries.json': { uk: { name: 'United Kingdom' } },
    'calendar_events.json': [],
    'scholarship_sources.json': [],
    'university_sources.json': { sources: [] },
    'programs_v7.json': [],
    'programs_research.json': {
      programs: [],
      alternative_programs: [],
      extra_universities: [],
      institution_logos: {},
    },
    'scholarship_calendar_findings.json': {},
    'catalog_meta.json': {},
  };
  try {
    for (const [file, data] of Object.entries(documents))
      await writeFile(join(root, file), JSON.stringify(data));
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('report tracks splits, merges, rewritten IDs and reviewed exceptions but flags unexplained loss', async () => {
  await withExample(async (root) => {
    const before: { inventory: Record<string, { records: { key: string }[] }> } = JSON.parse(
      report('--assets', root).output,
    );
    const exceptions = Object.values(before.inventory)
      .flatMap((group) => group.records)
      .filter((record) => !record.key.startsWith('listings:'))
      .map((record) => ({
        source: record.key,
        reason: 'Reviewed supporting document; retain in Git history.',
      }));
    const ledger = {
      targets: ['part-one', 'part-two', 'merged', 'new-id'],
      mappings: [
        {
          sources: ['listings:split'],
          targets: ['part-one', 'part-two'],
          reason: 'Separate admission and funding offers.',
        },
        {
          sources: ['listings:merge-a', 'listings:merge-b'],
          targets: ['merged'],
          reason: 'Same offer recorded twice.',
        },
        { sources: ['listings:rewrite'], targets: ['new-id'], reason: 'Use a readable stable ID.' },
      ],
      exceptions: [
        ...exceptions,
        { source: 'listings:retired', reason: 'Maintainer reviewed retirement.' },
      ],
    };
    const path = join(root, 'ledger.json');
    await writeFile(path, JSON.stringify(ledger));
    const missing = report('--assets', root, '--ledger', path);
    expect(missing.exit, missing.error).toBe(2);
    const data = JSON.parse(missing.output);
    expect(data.reconciliation.unexplainedLoss).toEqual(['listings:missing']);
    expect(data.reconciliation.splits).toEqual([ledger.mappings[0]]);
    expect(data.reconciliation.merges).toEqual([ledger.mappings[1]]);
    expect(data.reconciliation.rewrittenIds).toEqual([ledger.mappings[2]]);
    expect(data.reconciliation.exceptions).toContainEqual(ledger.exceptions.at(-1));
    expect(data.reconciliation.mergedTargets).toContainEqual({
      target: 'merged',
      sources: ['listings:merge-a', 'listings:merge-b'],
    });
    ledger.mappings.push({
      sources: ['listings:missing'],
      targets: ['merged'],
      reason: 'Also the same offer after review.',
    });
    await writeFile(path, JSON.stringify(ledger));
    const covered = report('--assets', root, '--ledger', path);
    expect(covered.exit, covered.error).toBe(0);
    expect(JSON.parse(covered.output).reconciliation.unexplainedLoss).toEqual([]);
  });
});

test('a rewrite into a retained ID also reports the merge, including split origins', async () => {
  await withExample(async (root) => {
    const path = join(root, 'ledger.json');
    const rewrite = { sources: ['listings:rewrite'], targets: ['merge-a'], reason: 'Same offer.' };
    const split = {
      sources: ['listings:split'],
      targets: ['merge-b', 'new'],
      reason: 'Separate offers.',
    };
    await writeFile(
      path,
      JSON.stringify({
        targets: ['merge-a', 'merge-b', 'new'],
        mappings: [rewrite, split],
        exceptions: [],
      }),
    );
    const result = report('--assets', root, '--ledger', path);
    expect(result.exit, result.error).toBe(2); // Other records still lack decisions.
    const { reconciliation } = JSON.parse(result.output);
    expect(reconciliation.mergedTargets).toEqual([
      { target: 'merge-a', sources: ['listings:rewrite', 'listings:merge-a'] },
      { target: 'merge-b', sources: ['listings:split', 'listings:merge-b'] },
    ]);
    expect(reconciliation.rewrittenIds).toEqual([rewrite]);
    expect(reconciliation.splits).toEqual([split]);
  });
});

test('unchanged listing IDs do not silently account for missing evidence or history', async () => {
  await withExample(async (root) => {
    const path = join(root, 'ledger.json');
    await writeFile(
      path,
      JSON.stringify({
        targets: ['missing', 'split', 'merge-a', 'merge-b', 'rewrite', 'retired'],
        mappings: [],
        exceptions: [],
      }),
    );
    const result = report('--assets', root, '--ledger', path);
    expect(result.exit, result.error).toBe(2);
    const data = JSON.parse(result.output);
    expect(data.reconciliation.unchanged).toHaveLength(6);
    expect(data.reconciliation.unexplainedLoss).toEqual([
      'countries:uk',
      'universitySourcesMetadata:document',
      'researchMetadata:document',
      'calendarFindings:document',
      'catalogMetadata:document',
    ]);
  });
});

test('invalid review decisions cannot hide loss', async () => {
  await withExample(async (root) => {
    const path = join(root, 'ledger.json');
    const decisions = [
      {
        targets: ['new'],
        mappings: [{ sources: ['listings:absent'], targets: ['new'], reason: 'Review' }],
        exceptions: [],
      },
      {
        targets: [],
        mappings: [{ sources: ['listings:missing'], targets: ['absent'], reason: 'Review' }],
        exceptions: [],
      },
      { targets: ['new', 'new'], mappings: [], exceptions: [] },
      {
        targets: ['new'],
        mappings: [{ sources: ['listings:missing'], targets: ['new'], reason: 'Review' }],
        exceptions: [{ source: 'listings:missing', reason: 'Also removed' }],
      },
    ];
    const errors = [
      'Unknown source: listings:absent',
      'Missing target: absent',
      'Duplicate target IDs',
      'Source has multiple decisions: listings:missing',
    ];
    for (const [index, ledger] of decisions.entries()) {
      await writeFile(path, JSON.stringify(ledger));
      const result = report('--assets', root, '--ledger', path);
      expect(result.exit, result.error).toBe(2);
      expect(JSON.parse(result.output).reconciliation.errors).toContain(errors[index]);
    }
    await writeFile(
      path,
      JSON.stringify({
        targets: [],
        mappings: [],
        exceptions: [{ source: 'listings:missing', reason: ' ' }],
      }),
    );
    const malformed = report('--assets', root, '--ledger', path);
    expect(malformed.exit).toBe(1);
    expect(malformed.output).toBe('');
  });
});

test('report exposes duplicate IDs, broken references and conflicting copies without treating history as active', async () => {
  await withExample(async (root) => {
    const changed = {
      id: 'missing',
      name: 'Changed copy',
      type: 'university',
      country: 'unknown',
      url: 'https://example.org/missing',
    };
    await writeFile(join(root, 'universities.json'), JSON.stringify([changed, changed]));
    await writeFile(
      join(root, 'calendar_events.json'),
      JSON.stringify([
        {
          id: 'orphan',
          programId: 'absent',
          kind: 'reference',
          sourceUrl: 'https://example.org/calendar',
        },
      ]),
    );
    await writeFile(
      join(root, 'scholarship_sources.json'),
      JSON.stringify([{ programId: 'absent', urls: ['https://example.org/evidence'] }]),
    );
    await writeFile(
      join(root, 'programs_research.json'),
      JSON.stringify({
        programs: [
          { id: 'old-id', name: 'Old record', official_url: 'https://example.org/missing' },
        ],
        alternative_programs: [],
        extra_universities: [],
        institution_logos: {},
      }),
    );
    const result = report('--assets', root);
    expect(result.exit, result.error).toBe(2);
    const data = JSON.parse(result.output);
    expect(data.baseline.distinctListingIds).toBe(6);
    expect(data.inventory.research.historyOnlyIds).toEqual(['old-id']);
    expect(data.issues.duplicates).toContainEqual({
      group: 'universities',
      id: 'missing',
      count: 2,
    });
    expect(data.issues.missingReferences).toContainEqual({
      source: 'universities:missing',
      target: 'countries:unknown',
    });
    expect(data.issues.missingReferences).toContainEqual({
      source: 'calendar:orphan',
      target: 'listings:absent',
    });
    expect(data.issues.missingReferences).toContainEqual({
      source: 'scholarshipSources:absent',
      target: 'listings:absent',
    });
    expect(data.issues.ambiguousRelationships).toContainEqual(
      expect.objectContaining({ source: 'research:old-id', candidates: ['listings:missing'] }),
    );
    expect(data.issues.ambiguousRelationships).toContainEqual(
      expect.objectContaining({
        source: 'universities:missing',
        reason: 'University profile differs from the active listing with the same ID',
      }),
    );
  });
});
