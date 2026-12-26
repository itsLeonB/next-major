import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCatalog } from '../../scripts/build-catalog';

async function fixture(run: (root: string, catalog: string, migrate: () => Promise<void>) => Promise<void>, keepRounds = false) {
  const root = await mkdtemp(join(tmpdir(), 'calendar-migration-'));
  const catalog = join(root, 'catalog');
  try {
    const { events } = await Bun.file('docs/research/catalog-archive/reports/calendar.json').json();
    const migrated = new Set<string>();
    for (const { target, round } of events) {
      if (round) migrated.add(join('assets/catalog/scholarships', target, 'rounds', round + '.yaml'));
    }
    await cp('assets/catalog', catalog, { recursive: true, filter: path => !path.endsWith('/generated') && (keepRounds || !migrated.has(path)) });
    await run(root, catalog, async () => {
      const child = Bun.spawn(['bun', 'scripts/migrate-calendar.ts', '--catalog', catalog, '--report', join(root, 'report.json')], { stderr: 'pipe' });
      expect(await new Response(child.stderr).text()).toBe('');
      expect(await child.exited).toBe(0);
    });
  } finally { await rm(root, { recursive: true, force: true }); }
}

const cscRoundIds = ['csu-silk-road-2027', 'indonesia-2027', 'pku-graduate-2026'];

test('rebuilds reviewed historical Rounds without advancing checks, copying terms or publishing PDF estimates', () => fixture(async (root, catalog, migrate) => {
  const output = join(root, 'published');
  const index = Bun.file(join(output, 'v1/discovery.json'));
  const detail = async (id: string) => {
    const { version } = await index.json();
    return (await Bun.file(join(output, 'v1', version, id + '.json')).json()).card.catalog.rounds;
  };
  await buildCatalog(catalog, output);
  const official = await detail('chinese-government-scholarship');
  expect(official.map(({ id }: { id: string }) => id)).toEqual(cscRoundIds);
  const report = Bun.file(join(root, 'report.json'));
  await migrate();
  const first = await report.text();
  expect(first).toBe(await Bun.file('docs/research/catalog-archive/reports/calendar.json').text());
  const { events, research, admissions, corrections } = JSON.parse(first);
  expect(corrections).toHaveLength(13);
  expect(corrections[2]).toMatchObject({ target: 'si-global-professionals', provider: 'swedish-institute' });
  expect(corrections[12].review).toContain('Unresolved');
  expect(research).toHaveLength(427);
  expect(research).toContainEqual(expect.objectContaining({ source: 'research:ntu', provider: 'ntu-university' }));
  expect(research).toContainEqual(expect.objectContaining({ source: 'research:nus-international', provider: 'uni-national-university-singapore-nus', review: expect.any(String) }));
  expect(research).toContainEqual(expect.objectContaining({ source: 'scholarshipSources:csc', target: 'chinese-government-scholarship' }));
  expect(admissions).toContainEqual({ target: 'clarendon', admission: 'oxford-graduate', provider: 'oxford-university' });
  expect(events).toHaveLength(38);
  expect(events.filter((event: { round?: string }) => event.round)).toHaveLength(13);
  expect(events).toContainEqual(expect.objectContaining({ target: 'chinese-government-scholarship', review: expect.any(String), record: expect.objectContaining({ id: 'pdf-csc-feb', year: 2026, months: [2] }) }));
  await buildCatalog(catalog, output);
  const { version, entries } = await index.json();
  const targets = new Set(events.filter((event: { round?: string }) => event.round).map((event: { target: string }) => event.target));
  expect(entries.filter((entry: { id: string; card: { catalogSummary: { hasRounds?: boolean } } }) =>
    targets.has(entry.id) && entry.card.catalogSummary.hasRounds)).toHaveLength(10);
  const [si] = await detail('si-global-professionals');
  expect(si).toMatchObject({ id: '2027', verification: { lastCheckedAt: '2026-12-03', status: 'confirmed' },
    applicationWindow: { opens: '2027-02-08', closes: { date: '2027-02-24', time: '14:59', timeZone: 'CET' } } });
  expect(si.milestones[0].period).toEqual({ start: '2026-10-16', end: '2027-01-15' });
  expect(si.verification.lastVerifiedAt).toBeUndefined();
  expect(si.funding).toBeUndefined();
  expect((await detail('eiffel'))[0].applicationWindow).toBeUndefined();
  const [kip] = await detail('kip-kuliah');
  expect(kip.applicationWindow).toBeUndefined();
  expect(kip.milestones[2].period).toEqual({ start: { date: '2026-03-25', time: '15:30', timeZone: 'Asia/Jakarta' },
    end: { date: '2026-04-07', time: '14:30', timeZone: 'Asia/Jakarta' } });
  expect(await detail('chinese-government-scholarship')).toEqual(official);
  expect((await detail('tanoto-teladan'))[0].applicationWindow).toEqual({ opens: '2026-07-01', closes: '2026-09-07' });
  await migrate();
  expect(await report.text()).toBe(first);
  await buildCatalog(catalog, output);
  expect((await index.json()).version).toBe(version);
}), 20000);

test('keeps changed official evidence and broken links in review, not the public Catalog', () => fixture(async (root, catalog) => {
  for (const file of ['programs.json', 'universities.json', 'countries.json', 'programs_v7.json', 'programs_research.json',
    'scholarship_sources.json', 'university_sources.json', 'catalog_meta.json', 'scholarship_calendar_findings.json',
    'reports/universities.json', 'reports/scholarships.json']) await cp(join('docs/research/catalog-archive', file), join(root, file));
  const events = await Bun.file('docs/research/catalog-archive/calendar_events.json').json();
  events[0].note.en = 'The provider has not confirmed this schedule.';
  events.push({ ...events[0], id: 'unresolved', programId: 'missing' });
  await writeFile(join(root, 'calendar_events.json'), JSON.stringify(events));
  const report = join(root, 'report.json');
  const command = ['bun', 'scripts/migrate-calendar.ts', '--assets', root, '--catalog', catalog, '--report', report];
  const lpdp = 'scholarships/lpdp/rounds/2026-2.yaml';
  const existing = join(catalog, lpdp);
  const missing = join(catalog, 'scholarships/kip-kuliah/rounds/2026.yaml');
  const cscDir = join(catalog, 'scholarships/chinese-government-scholarship');
  const opportunity = Bun.file(join(cscDir, 'opportunity.yaml'));
  const scheme = Bun.YAML.parse(await opportunity.text()) as Record<string, unknown>;
  delete scheme.studyOptions;
  await Bun.write(opportunity, Bun.YAML.stringify(scheme));
  for (const id of cscRoundIds) await rm(join(cscDir, 'rounds', id + '.yaml'));
  await rm(missing);
  await writeFile(report, 'Approved report');
  const stale = Bun.spawnSync(command);
  expect(stale.exitCode).not.toBe(0);
  expect(stale.stderr.toString()).toContain(lpdp);
  expect(await Bun.file(existing).text()).toBe(await Bun.file(join('assets/catalog', lpdp)).text());
  expect(await Bun.file(report).text()).toBe('Approved report');
  expect(await Bun.file(missing).exists()).toBe(false);
  await rm(existing);
  expect(await Bun.spawn(command).exited).toBe(0);
  const review = (await Bun.file(report).json()).events;
  expect(review[0].review).toContain('unsupported');
  expect(review.at(-1).review).toContain('Unresolved');
  const output = join(root, 'published');
  await buildCatalog(catalog, output);
  const { version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const csc = await Bun.file(join(output, 'v1', version, 'chinese-government-scholarship.json')).json();
  expect(csc.card.catalog.rounds).toBeUndefined();
  expect((await Bun.file(join(output, 'v1', version, 'lpdp.json')).json()).opportunity.rounds).toBeUndefined();
  await writeFile(join(catalog, 'scholarships/clarendon/opportunity.yaml'),
    (await Bun.file('assets/catalog/scholarships/clarendon/opportunity.yaml').text()).replace('oxford-graduate', 'missing-admission'));
  const invalid = Bun.spawnSync(command);
  expect(invalid.exitCode).not.toBe(0);
  expect(invalid.stderr.toString()).toContain('Expected related Admission Opportunity: missing-admission');
}, true), 20000);
