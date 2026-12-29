import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';
import { parse, stringify } from 'yaml';

test('unknown optional Provider country does not remove identity, website or required evidence', async () => {
  const root = await mkdtemp(join(tmpdir(), 'provider-country-'));
  try {
    const source = join(root, 'source'),
      output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    const path = join(source, 'providers/example-college.yaml');
    const provider = parse(await Bun.file(path).text());
    delete provider.country;
    await Bun.write(path, stringify(provider));
    await buildCatalog(source, output);
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const publication = await index.text();
    const { version } = JSON.parse(publication);
    const detail = await Bun.file(join(output, 'v1', version, 'example-college.json')).json();
    expect(detail.provider).toMatchObject({
      id: 'example-college',
      name: 'Example College',
      website: 'https://college.example/',
      verification: { officialSourceUrls: ['https://college.example/example-college'] },
    });
    expect(detail.provider.country).toBeUndefined();
    expect(detail.card.catalogSummary.providerCountries).toEqual([]);
    for (const field of ['name', 'website', 'verification']) {
      const invalid = { ...provider };
      delete invalid[field];
      await Bun.write(path, stringify(invalid));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await index.text()).toBe(publication);
    }
    await Bun.write(
      path,
      stringify({
        ...provider,
        verification: { status: 'confirmed', sourceUrls: provider.verification.sourceUrls },
      }),
    );
    await expect(buildCatalog(source, output)).rejects.toThrow();
    expect(await index.text()).toBe(publication);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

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
    expect(card.catalog.studyOptions).toContainEqual(
      expect.objectContaining({
        routeId: 'local',
        findings: { nationality: expect.objectContaining({ countries: ['japan'] }) },
      }),
    );
    const file = Bun.file(join(source, 'scholarships/bridge-award/opportunity.yaml'));
    await Bun.write(file, (await file.text()).replace('presence: [japan]', 'presence: [unknown]'));
    await expect(buildCatalog(source, output)).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
