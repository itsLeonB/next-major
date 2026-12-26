import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';

async function fixture(run: (source: string, output: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'study-matches-'));
  try {
    const source = join(root, 'source');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/study-matches', source, { recursive: true });
    const output = join(root, 'output');
    await buildCatalog(source, output);
    await run(source, output);
  } finally { await rm(root, { recursive: true, force: true }); }
}

test('publishes shared evidence and exceptions independently of record verification', () => fixture(async (_, output) => {
  const { version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v1', version, 'scope-award.json')).json();
  expect(card.catalog.verification.status).toBe('unconfirmed');
  expect(card.catalog.sharedFindings.degreeLevel).toMatchObject({ confidence: 'confirmed', sources: [{ url: 'https://college.example/levels', checkedAt: '2025-02-10' }] });
  expect(card.catalog.studyOptions[2]).toMatchObject({ roundId: 'autumn', routeId: 'partner', findings: { degreeLevel: { result: 'fail' } } });
  expect(card.catalog.studyOptions[4].findings.destinationCountry).toMatchObject({ confidence: 'assumed', assumption: 'The partner list includes the Singapore campus.', gap: 'The award does not name the campus.' });
}));

test('invalid evidence and broken scopes cannot replace the published Catalog', () => fixture(async (source, output) => {
  const file = Bun.file(join(source, 'scholarships/scope-award/opportunity.yaml'));
  const yaml = await file.text();
  const index = Bun.file(join(output, 'v1/discovery.json'));
  const published = await index.text();
  for (const [from, to] of [
    ['id: nomination', 'id: direct'], ['roundId: autumn', 'roundId: missing'], ['routeId: campus', 'routeId: missing'],
    ['roundId: autumn', 'roundId: spring'], ['roundId: autumn', ''], ['id: direct', 'id: direct\n    degreeProgramId: unknown'],
    ['destinationCountry: uk', 'destinationCountry: unknown'], ['2025-02-10', '2025-02-31'],
    ['assumption: The', 'assumption: # The'], ['gap: The', 'gap: # The'], ['https://college.example/b,', 'https://college.example/a,'],
  ] as const) {
    await Bun.write(file, yaml.replace(from, to));
    await expect(buildCatalog(source, output)).rejects.toThrow();
    expect(await index.text()).toBe(published);
  }
}));

test('past terms keep their dated assumption without creating a Round or deadline', () => fixture(async (_, output) => {
  const { version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v1', version, 'archive-award.json')).json();
  expect(card.catalog.studyOptions[1].pastTerms).toMatchObject({ year: 2024, gap: 'Current terms unavailable.' });
  expect(card.catalog.rounds).toBeUndefined();
  expect(card.catalogSummary.hasRounds).toBeUndefined();
}));
