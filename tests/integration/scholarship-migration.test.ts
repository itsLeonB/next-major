import { expect, test } from 'bun:test';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

async function contents(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (entry.isDirectory())
      for (const [path, text] of Object.entries(await contents(join(root, entry.name))))
        result[`${entry.name}/${path}`] = text;
    else result[entry.name] = await readFile(join(root, entry.name), 'utf8');
  }
  return result;
}
function run(...args: string[]) {
  const result = Bun.spawnSync(['bun', ...args]);
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return result.stdout.toString();
}

test('all archived scholarship listings convert repeatedly into distinct discoverable offers with shared Providers', async () => {
  const root = await mkdtemp(join(tmpdir(), 'scholarship-migration-'));
  const catalog = join(root, 'catalog'),
    report = join(root, 'scholarships.json'),
    output = join(root, 'published');
  try {
    await cp('tests/fixtures/migration/seed', catalog, { recursive: true });
    const seed = await contents(catalog);
    const archive = 'docs/research/catalog-archive';
    const args = [
      'scripts/migrate-scholarships.ts',
      '--assets',
      archive,
      '--catalog',
      catalog,
      '--report',
      report,
    ];
    run(...args);
    const first = await contents(catalog),
      firstReport = await readFile(report, 'utf8');
    run(...args);
    expect(await contents(catalog)).toEqual(first);
    expect(await readFile(report, 'utf8')).toBe(firstReport);
    for (const [path, content] of Object.entries(seed)) expect(first[path]).toBe(content);
    const astar = parse(first['providers/astar.yaml']!);
    expect(astar).toEqual({
      name: 'A*STAR',
      website: 'https://www.a-star.edu.sg/',
      verification: {
        status: 'unconfirmed',
        officialSourceUrls: [],
        sourceUrls: [
          'https://www.a-star.edu.sg/scholarships/for-graduate-studies/singapore-international-graduate-award-singa',
        ],
      },
    });
    const reconciliation = JSON.parse(firstReport);
    const reviewed = await Bun.file(join(archive, 'reports/scholarships.json')).json();
    expect(reconciliation.inputs).toEqual(reviewed.inputs);
    expect(reconciliation.baseline).toBe(reviewed.mappings.length);
    expect(reconciliation.mappings).toEqual(reviewed.mappings);
    expect(reconciliation.history).toEqual(reviewed.history);
    expect(reconciliation.unexplainedLoss).toEqual([]);
    expect(reconciliation.rewrittenIds).toContainEqual({
      source: 'csc',
      target: 'chinese-government-scholarship',
    });
    expect(
      reconciliation.history.some(
        (row: { source: string }) => row.source === 'research:nus-international',
      ),
    ).toBe(true);
    run('scripts/build-catalog.ts', catalog, output);
    const discovery = JSON.parse(await readFile(join(output, 'v2/discovery.json'), 'utf8'));
    const entries = discovery.entries.filter(
      (row: { card: { type: string } }) => row.card.type === 'scholarship',
    );
    expect(entries.map((row: { id: string }) => row.id).sort()).toEqual(
      reviewed.mappings.map((row: { target: string }) => row.target).sort(),
    );
    expect(new Set(entries.map((row: { id: string }) => row.id)).size).toBe(entries.length);
    expect(entries.some((row: { id: string }) => row.id === 'csc')).toBe(false);
    for (const id of ['fulbright-masters', 'fulbright-phd']) {
      const entry = entries.find((row: { id: string }) => row.id === id);
      expect(entry).toBeDefined();
      const detail = JSON.parse(
        await readFile(join(output, entry.detailPath.replace('/assets/catalog/', '')), 'utf8'),
      );
      expect(detail.opportunity.primaryProvider).toBe('aminef');
      expect(detail.opportunity.verification.status).toBe('unconfirmed');
      expect(detail.opportunity.verification.lastCheckedAt).toBe('2026-12-03');
      expect(detail.opportunity.verification.lastVerifiedAt).toBeUndefined();
      expect(detail.opportunity.rounds).toBeUndefined();
      expect(detail.opportunity.description).toContain(
        id === 'fulbright-masters' ? 'US master’s study' : 'US doctoral study',
      );
    }
    expect(
      Object.keys(first).filter((path) => path.endsWith('providers/aminef.yaml')),
    ).toHaveLength(1);
    const detail = async (id: string) => {
      const entry = entries.find((row: { id: string }) => row.id === id);
      return JSON.parse(
        await readFile(join(output, entry.detailPath.replace('/assets/catalog/', '')), 'utf8'),
      ).opportunity;
    };
    expect(await detail('mext')).toMatchObject({
      name: 'Japanese Government (MEXT) Scholarship',
      applicationMethod: 'nomination',
      verification: {
        status: 'unconfirmed',
        lastCheckedAt: '2026-12-03',
        lastVerifiedAt: '2026-12-03',
      },
    });
    expect(await detail('melbourne-research')).toMatchObject({
      primaryProvider: 'melbourne-university',
      applicationMethod: 'automatic-consideration',
      eligibleUniversities: ['melbourne-university'],
    });
    expect(await detail('eiffel')).toMatchObject({ applicationMethod: 'nomination' });
    expect(await detail('lpdp')).toMatchObject({
      destinations: ['international'],
      destinationsComplete: false,
      applicationMethod: 'unknown',
    });
    expect(await detail('clarendon')).toMatchObject({
      verification: { lastCheckedAt: '2026-12-25', lastCheckOutcome: 'failed' },
    });
    expect(JSON.stringify(await contents(output))).not.toContain('verification_notes');
    expect(
      reconciliation.history.find((row: { source: string }) => row.source === 'research:mext')
        .record,
    ).toMatchObject({
      source_is_official: true,
      verified_on: '2026-12-03',
      verification_notes: expect.stringContaining('Do not imply'),
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}, 30_000);

test('an unreviewed source identity cannot partly replace the Catalog or its reconciliation report', async () => {
  const root = await mkdtemp(join(tmpdir(), 'scholarship-migration-invalid-'));
  const assets = join(root, 'assets'),
    catalog = join(root, 'catalog'),
    report = join(root, 'report.json');
  try {
    await mkdir(assets);
    for (const file of [
      'programs.json',
      'universities.json',
      'programs_v7.json',
      'programs_research.json',
      'scholarship_sources.json',
    ]) {
      await cp(join('docs/research/catalog-archive', file), join(assets, file));
    }
    await mkdir(catalog);
    await writeFile(join(catalog, 'sentinel'), 'Approved Catalog');
    await writeFile(report, 'Approved report');
    const listings = JSON.parse(await readFile(join(assets, 'programs.json'), 'utf8'));
    listings.push({
      ...listings.find((row: { id: string }) => row.id === 'mext'),
      id: 'unreviewed-offer',
    });
    await writeFile(join(assets, 'programs.json'), JSON.stringify(listings));
    const result = Bun.spawnSync([
      'bun',
      'scripts/migrate-scholarships.ts',
      '--assets',
      assets,
      '--catalog',
      catalog,
      '--report',
      report,
    ]);
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr.toString()).toContain(
      'Scholarship requires an identity decision: unreviewed-offer',
    );
    expect(await contents(catalog)).toEqual({ sentinel: 'Approved Catalog' });
    expect(await readFile(report, 'utf8')).toBe('Approved report');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
