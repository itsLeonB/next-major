import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';

test('publishes Provider rules and Route exceptions but rejects unknown interview countries', async () => {
  const root = await mkdtemp(join(tmpdir(), 'eligibility-'));
  try {
    const source = join(root, 'source');
    const output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/study-matches', source, { recursive: true });
    await buildCatalog(source, output);
    const { version } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const { card } = await Bun.file(join(output, 'v1', version, 'bridge-award.json')).json();
    expect(card.catalog.sharedFindings.nationality.countries).toEqual(['indonesia', 'malaysia']);
    expect(card.catalog.studyOptions).toContainEqual(expect.objectContaining({
      routeId: 'local', findings: { nationality: expect.objectContaining({ countries: ['japan'] }) },
    }));
    const file = Bun.file(join(source, 'scholarships/bridge-award/opportunity.yaml'));
    await Bun.write(file, (await file.text()).replace('presence: [japan]', 'presence: [unknown]'));
    await expect(buildCatalog(source, output)).rejects.toThrow();
  } finally { await rm(root, { recursive: true, force: true }); }
});
