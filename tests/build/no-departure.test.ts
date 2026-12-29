import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';

test('departure evidence stays with the applicable Route and cannot overstate permission', async () => {
  const root = await mkdtemp(join(tmpdir(), 'departure-'));
  try {
    const source = join(root, 'source');
    const output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/study-matches', source, { recursive: true });
    await buildCatalog(source, output);
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const published = await index.text();
    const { card } = await Bun.file(
      join(output, 'v1', JSON.parse(published).version, 'mobility-award.json'),
    ).json();
    expect(card.catalog.sharedFindings.noDeparture).toMatchObject({
      terms: 'explicit',
      sources: [{ url: 'https://college.example/stay', checkedAt: '2025-03-01' }],
    });
    expect(card.catalog.studyOptions).toMatchObject([
      { routeId: 'campus' },
      { routeId: 'partner', findings: { noDeparture: { terms: 'deferred', result: 'fail' } } },
      {
        routeId: 'regional',
        findings: { noDeparture: { terms: 'checked-silence', confidence: 'assumed' } },
      },
      { routeId: 'exchange', findings: { noDeparture: { confidence: 'conflicting' } } },
      { routeId: 'local', findings: { noDeparture: { confidence: 'unknown' } } },
    ]);
    const file = Bun.file(join(source, 'scholarships/mobility-award/opportunity.yaml'));
    const yaml = await file.text();
    for (const replacement of ['mandatory', 'deferred', 'checked-silence', 'unchecked']) {
      await Bun.write(file, yaml.replace('terms: explicit', `terms: ${replacement}`));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await index.text()).toBe(published);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
