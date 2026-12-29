import { expect, test } from 'bun:test';
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse, stringify } from 'yaml';

async function command(script: string, ...args: string[]) {
  const child = Bun.spawn(['bun', resolve(script), ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { code, stdout, stderr };
}

async function fixture(
  run: (root: string, assets: string, catalog: string, report: string) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-universities-'));
  const assets = join(root, 'assets');
  const catalog = join(assets, 'catalog');
  await cp('tests/fixtures/migration/seed', catalog, { recursive: true });
  await cp(
    'tests/fixtures/catalog-rounds/providers/sample-university.yaml',
    join(catalog, 'providers/sample-university.yaml'),
  );
  for (const file of ['universities.json', 'programs.json', 'university_sources.json'])
    await cp(join('docs/research/catalog-archive', file), join(assets, file));
  try {
    await run(root, assets, catalog, join(root, 'universities-report.json'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
const migrate = (assets: string, catalog: string, report: string) =>
  command(
    'scripts/migrate-universities.ts',
    '--assets',
    assets,
    '--catalog',
    catalog,
    '--report',
    report,
  );

test('a reviewed University correction blocks the entire conversion before any writes', () =>
  fixture(async (_, assets, catalog, report) => {
    const path = join(catalog, 'providers/uni-massachusetts-institute-technology-mit.yaml');
    expect(await migrate(assets, catalog, report)).toMatchObject({ code: 0, stderr: '' });
    await rm(report);
    const mit = parse(await readFile(path, 'utf8'));
    mit.verification.status = 'confirmed';
    mit.description = 'Reviewed University description.';
    await writeFile(path, stringify(mit));
    await rm(join(catalog, 'providers/oxford-university.yaml'));
    const before = await files(catalog);
    expect(await migrate(assets, catalog, report)).toMatchObject({
      code: 1,
      stderr: expect.stringContaining('uni-massachusetts-institute-technology-mit'),
    });
    expect(await files(catalog)).toEqual(before);
    expect(await Bun.file(report).exists()).toBe(false);
  }));

async function files(directory: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory())
      for (const [path, content] of Object.entries(await files(join(directory, entry.name))))
        result[entry.name + '/' + path] = content;
    else result[entry.name] = await readFile(join(directory, entry.name), 'utf8');
  }
  return result;
}

test(
  'converts all archived University profiles to repeatable Providers and published discovery/details, not admissions',
  () =>
    fixture(async (root, assets, catalog, reportPath) => {
      const before = await files(catalog);
      const profiles: { id: string }[] = JSON.parse(
        await readFile(join(assets, 'universities.json'), 'utf8'),
      );
      expect(await migrate(assets, catalog, reportPath)).toMatchObject({ code: 0, stderr: '' });
      const report = JSON.parse(await readFile(reportPath, 'utf8'));
      const targets = new Set(profiles.map((profile) => profile.id));
      expect(targets.size).toBe(profiles.length);
      expect(report.counts).toEqual({
        profiles: profiles.length,
        providers: targets.size,
        mergedProfiles: 0,
      });
      const reviewed = await Bun.file(
        'docs/research/catalog-archive/reports/universities.json',
      ).json();
      expect(report.mappings).toEqual(reviewed.mappings);
      expect(report.unexplainedSources).toEqual([]);
      const converted = await files(catalog);
      expect(report.mappings.map((mapping: { target: string }) => mapping.target).sort()).toEqual(
        [...targets].sort(),
      );
      const universities = [...targets];
      for (const id of targets)
        expect(parse(converted[`providers/${id}.yaml`]!).university).toBeTruthy();
      for (const [path, content] of Object.entries(before)) {
        const id = path.match(/^providers\/(.+)\.ya?ml$/)?.[1];
        if (id && targets.has(id)) continue;
        expect(converted[path]).toBe(content);
        if (id && parse(content).university) universities.push(id);
      }
      const paths = new Set(Object.keys(before));
      for (const id of targets) paths.add(`providers/${id}.yaml`);
      expect(Object.keys(converted).sort()).toEqual([...paths].sort());
      const mit = parse(converted['providers/uni-massachusetts-institute-technology-mit.yaml']!);
      expect(mit).toMatchObject({
        name: 'Massachusetts Institute of Technology (MIT)',
        website: 'https://www.mit.edu/',
        country: 'usa',
        logo: 'qs-massachusetts-institute-technology-mit.jpg',
        description:
          'Explore study options at Massachusetts Institute of Technology (MIT) in Cambridge, United States. Check programmes, entry requirements, fees, and application dates on the university website.',
        university: {
          city: 'Cambridge',
          rankings: [
            {
              system: 'qs',
              rank: '1',
              rankNumber: 1,
              year: 2027,
              source:
                'https://www.topuniversities.com/universities/massachusetts-institute-technology-mit',
            },
            {
              system: 'the',
              rank: '2',
              rankNumber: 2,
              year: 2027,
              source:
                'https://www.timeshighereducation.com/world-university-rankings/massachusetts-institute-technology',
            },
          ],
        },
        verification: { status: 'unconfirmed' },
      });
      expect(mit.verification.lastVerifiedAt).toBeUndefined();
      expect(mit.verification.lastCheckedAt).toBeUndefined();
      expect(mit.verification.sourceUrls).toContain('https://ror.org/042nb2s44');
      expect(mit.verification.sourceUrls).toContain(
        'https://www.topuniversities.com/sites/default/files/massachusetts-institute-of-technology-mit_410_small.jpg',
      );
      expect(
        report.mappings.find(
          (mapping: { target: string }) =>
            mapping.target === 'uni-massachusetts-institute-technology-mit',
        ).legacyEvidence[0].verifiedAt,
      ).toBe('2026-12-03');
      const firstReport = await readFile(reportPath, 'utf8');
      expect(await migrate(assets, catalog, reportPath)).toMatchObject({ code: 0, stderr: '' });
      expect(await files(catalog)).toEqual(converted);
      expect(await readFile(reportPath, 'utf8')).toBe(firstReport);
      const output = join(root, 'published');
      expect(await command('scripts/build-catalog.ts', catalog, output)).toMatchObject({
        code: 0,
        stderr: '',
      });
      const published = await files(output);
      const index = JSON.parse(published['v1/discovery.json']!);
      const publishedUniversities = index.entries.filter(
        (entry: { card: { catalogSummary: { kind: string } } }) =>
          entry.card.catalogSummary.kind === 'university',
      );
      expect(publishedUniversities.map((entry: { id: string }) => entry.id).sort()).toEqual(
        universities.sort(),
      );
      for (const id of [
        'uni-massachusetts-institute-technology-mit',
        'oxford-university',
        'uni-kaist',
        'tokyo-university',
      ]) {
        const entries = index.entries.filter((entry: { id: string }) => entry.id === id);
        expect(entries).toHaveLength(1);
        const detail = JSON.parse(
          published[entries[0].detailPath.replace('/assets/catalog/', '')]!,
        );
        expect(detail.provider.id).toBe(id);
        expect(detail.card.catalog.kind).toBe('provider');
        expect(detail.card.catalog.verification.status).toBe('unconfirmed');
        expect(detail.version).toBe(index.version);
      }
      expect(
        index.entries.some((entry: { id: string }) => entry.id === 'uni-university-oxford'),
      ).toBe(false);
    }),
  30000,
);

test(
  'merges duplicate institution profiles without losing alternative facts or inventing verification',
  () =>
    fixture(async (root, assets, catalog, reportPath) => {
      const profiles = JSON.parse(await readFile(join(assets, 'universities.json'), 'utf8'));
      const mit = profiles[0];
      profiles.push({
        ...mit,
        id: 'duplicate-mit',
        city: 'Alternative city',
        url: 'https://www.mit.edu/alternative',
        logoUrl: 'https://www.mit.edu/alternative-logo.png',
      });
      await writeFile(join(assets, 'universities.json'), JSON.stringify(profiles));
      expect(await migrate(assets, catalog, reportPath)).toMatchObject({ code: 0, stderr: '' });
      const report = JSON.parse(await readFile(reportPath, 'utf8'));
      expect(report.counts).toEqual({
        profiles: profiles.length,
        providers: profiles.length - 1,
        mergedProfiles: 1,
      });
      const mapping = report.mappings.find((row: { target: string }) => row.target === mit.id);
      expect(mapping.sources).toContain('universities:duplicate-mit');
      expect(mapping.differences).toContainEqual({
        source: 'duplicate-mit',
        field: 'city',
        retained: 'Cambridge',
        alternative: 'Alternative city',
      });
      expect(mapping.legacyEvidence).toContainEqual(
        expect.objectContaining({
          id: 'duplicate-mit',
          logoUrl: 'https://www.mit.edu/alternative-logo.png',
        }),
      );
      const record = parse(await readFile(join(catalog, 'providers', mit.id + '.yaml'), 'utf8'));
      expect(record.verification.status).toBe('unconfirmed');
      expect(record.verification.sourceUrls).toContain('https://www.mit.edu/alternative');
      expect(record.university.city).toBe('Cambridge');
      expect(await Bun.file(join(catalog, 'providers/duplicate-mit.yaml')).exists()).toBe(false);
      const output = join(root, 'published');
      expect(await command('scripts/build-catalog.ts', catalog, output)).toMatchObject({
        code: 0,
        stderr: '',
      });
      const index = JSON.parse(await readFile(join(output, 'v1/discovery.json'), 'utf8'));
      expect(
        index.entries.filter((entry: { card: { name: string } }) => entry.card.name === mit.name),
      ).toHaveLength(1);
      const first = await readFile(reportPath, 'utf8');
      expect(await migrate(assets, catalog, reportPath)).toMatchObject({ code: 0, stderr: '' });
      expect(await readFile(reportPath, 'utf8')).toBe(first);
    }),
  30000,
);
