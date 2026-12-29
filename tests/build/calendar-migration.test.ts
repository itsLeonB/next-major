import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCatalog } from '../../scripts/build-catalog';
import { migrateScholarships } from '../../scripts/migrate-scholarships';
import { migrateUniversities } from '../../scripts/migrate-universities';

const archive = 'docs/research/catalog-archive';
const csc = 'chinese-government-scholarship';
const options = [
  { id: 'csu-silk-road-masters', roundId: 'csu-silk-road-2027', routeId: 'type-b' },
  { id: 'indonesia-embassy-masters', roundId: 'indonesia-2027', routeId: 'type-a' },
  { id: 'pku-type-b-masters', roundId: 'pku-graduate-2026', routeId: 'type-b' },
].map((option) => ({ ...option, degreeLevel: 'S2', destinationCountry: 'china' }));

async function fixture(
  run: (root: string, catalog: string, migrate: () => Promise<void>) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), 'calendar-migration-'));
  const catalog = join(root, 'catalog');
  try {
    await cp('tests/fixtures/migration/seed', catalog, { recursive: true });
    await migrateUniversities(archive, catalog, join(root, 'universities.json'));
    await migrateScholarships(archive, catalog, join(root, 'scholarships.json'));
    await run(root, catalog, async () => {
      const child = Bun.spawn(
        [
          'bun',
          'scripts/migrate-calendar.ts',
          '--assets',
          archive,
          '--catalog',
          catalog,
          '--report',
          join(root, 'report.json'),
        ],
        { stderr: 'pipe' },
      );
      expect(await new Response(child.stderr).text()).toBe('');
      expect(await child.exited).toBe(0);
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const cscRoundIds = options.map((option) => option.roundId);

test(
  'rebuilds reviewed historical Rounds without advancing checks, copying terms or publishing PDF estimates',
  () =>
    fixture(async (root, catalog, migrate) => {
      const dir = join(catalog, 'scholarships', csc);
      await cp('tests/fixtures/migration/rounds', join(dir, 'rounds'), { recursive: true });
      const opportunity = Bun.file(join(dir, 'opportunity.yaml'));
      const scheme = Bun.YAML.parse(await opportunity.text()) as Record<string, unknown>;
      await Bun.write(opportunity, Bun.YAML.stringify({ ...scheme, studyOptions: options }));
      const output = join(root, 'published');
      const index = Bun.file(join(output, 'v1/discovery.json'));
      const detail = async (id: string) => {
        const { version } = await index.json();
        return (await Bun.file(join(output, 'v1', version, id + '.json')).json()).card.catalog
          .rounds;
      };
      await buildCatalog(catalog, output);
      const official = await detail('chinese-government-scholarship');
      expect(official.map(({ id }: { id: string }) => id)).toEqual(cscRoundIds);
      const report = Bun.file(join(root, 'report.json'));
      await migrate();
      const first = await report.text();
      const reviewed = await Bun.file(join(archive, 'reports/calendar.json')).text();
      expect(first).toBe(reviewed);
      const { events, research, admissions, corrections } = JSON.parse(first);
      const findings = await Bun.file(join(archive, 'scholarship_calendar_findings.json')).json();
      expect(corrections).toHaveLength(findings.factualCorrections.length);
      expect(corrections[2]).toMatchObject({
        target: 'si-global-professionals',
        provider: 'swedish-institute',
      });
      expect(corrections.at(-1).review).toContain('Unresolved');
      const previous = await Bun.file(join(archive, 'programs_v7.json')).json();
      const studies = await Bun.file(join(archive, 'programs_research.json')).json();
      const scholarships = await Bun.file(join(archive, 'scholarship_sources.json')).json();
      const universities = await Bun.file(join(archive, 'university_sources.json')).json();
      const records = [
        ...studies.programs,
        ...studies.alternative_programs,
        ...studies.extra_universities,
      ];
      expect(research.map((row: { source: string }) => row.source).sort()).toEqual(
        [
          ...previous.map(({ id }: { id: string }) => 'previousListings:' + id),
          ...records.map(({ id }) => 'research:' + id),
          ...scholarships.map(
            ({ programId }: { programId: string }) => 'scholarshipSources:' + programId,
          ),
          ...universities.sources.map(({ id }: { id: string }) => 'universitySources:' + id),
        ].sort(),
      );
      expect(research).toContainEqual(
        expect.objectContaining({ source: 'research:ntu', provider: 'ntu-university' }),
      );
      expect(research).toContainEqual(
        expect.objectContaining({
          source: 'research:nus-international',
          provider: 'uni-national-university-singapore-nus',
          review: expect.any(String),
        }),
      );
      expect(research).toContainEqual(
        expect.objectContaining({
          source: 'scholarshipSources:csc',
          target: 'chinese-government-scholarship',
        }),
      );
      expect(admissions).toContainEqual({
        target: 'clarendon',
        admission: 'oxford-graduate',
        provider: 'oxford-university',
      });
      expect(events.map((event: { record: unknown }) => event.record)).toEqual(
        await Bun.file(join(archive, 'calendar_events.json')).json(),
      );
      expect(events).toContainEqual(
        expect.objectContaining({
          target: 'chinese-government-scholarship',
          review: expect.any(String),
          record: expect.objectContaining({ id: 'pdf-csc-feb', year: 2026, months: [2] }),
        }),
      );
      await buildCatalog(catalog, output);
      const { version, entries } = await index.json();
      const expected = new Map<string, Set<string>>([[csc, new Set(cscRoundIds)]]);
      for (const { target, round } of JSON.parse(reviewed).events) {
        if (!round) continue;
        if (!expected.has(target)) expected.set(target, new Set());
        expected.get(target)!.add(round);
      }
      const withRounds = entries.filter(
        (entry: { card: { catalogSummary: { hasRounds?: boolean } } }) =>
          entry.card.catalogSummary.hasRounds,
      );
      expect(withRounds.map((entry: { id: string }) => entry.id).sort()).toEqual(
        [...expected.keys()].sort(),
      );
      for (const [target, ids] of expected) {
        expect((await detail(target)).map((round: { id: string }) => round.id).sort()).toEqual(
          [...ids].sort(),
        );
      }
      const published = await Bun.file(join(output, 'v1', version, csc + '.json')).json();
      expect(published.card.catalog.studyOptions).toEqual(options);
      const [si] = await detail('si-global-professionals');
      expect(si).toMatchObject({
        id: '2027',
        verification: { lastCheckedAt: '2026-12-03', status: 'confirmed' },
        applicationWindow: {
          opens: '2027-02-08',
          closes: { date: '2027-02-24', time: '14:59', timeZone: 'CET' },
        },
      });
      expect(si.milestones[0].period).toEqual({ start: '2026-10-16', end: '2027-01-15' });
      expect(si.verification.lastVerifiedAt).toBeUndefined();
      expect(si.funding).toBeUndefined();
      expect((await detail('eiffel'))[0].applicationWindow).toBeUndefined();
      const [kip] = await detail('kip-kuliah');
      expect(kip.applicationWindow).toBeUndefined();
      expect(kip.milestones[2].period).toEqual({
        start: { date: '2026-03-25', time: '15:30', timeZone: 'Asia/Jakarta' },
        end: { date: '2026-04-07', time: '14:30', timeZone: 'Asia/Jakarta' },
      });
      expect(await detail('chinese-government-scholarship')).toEqual(official);
      expect((await detail('tanoto-teladan'))[0].applicationWindow).toEqual({
        opens: '2026-07-01',
        closes: '2026-09-07',
      });
      await migrate();
      expect(await report.text()).toBe(first);
      await buildCatalog(catalog, output);
      expect((await index.json()).version).toBe(version);
    }),
  20000,
);

test(
  'keeps changed official evidence and broken links in review, not the public Catalog',
  () =>
    fixture(async (root, catalog, migrate) => {
      await migrate();
      for (const file of [
        'programs.json',
        'universities.json',
        'countries.json',
        'programs_v7.json',
        'programs_research.json',
        'scholarship_sources.json',
        'university_sources.json',
        'catalog_meta.json',
        'scholarship_calendar_findings.json',
        'reports/universities.json',
        'reports/scholarships.json',
      ])
        await cp(join(archive, file), join(root, file));
      const events = await Bun.file(join(archive, 'calendar_events.json')).json();
      events[0].note.en = 'The provider has not confirmed this schedule.';
      events.push({ ...events[0], id: 'unresolved', programId: 'missing' });
      await writeFile(join(root, 'calendar_events.json'), JSON.stringify(events));
      const report = join(root, 'report.json');
      const command = [
        'bun',
        'scripts/migrate-calendar.ts',
        '--assets',
        root,
        '--catalog',
        catalog,
        '--report',
        report,
      ];
      const lpdp = 'scholarships/lpdp/rounds/2026-2.yaml';
      const existing = join(catalog, lpdp);
      const approved = await Bun.file(existing).text();
      const missing = join(catalog, 'scholarships/kip-kuliah/rounds/2026.yaml');
      await rm(missing);
      await writeFile(report, 'Approved report');
      const stale = Bun.spawnSync(command);
      expect(stale.exitCode).not.toBe(0);
      expect(stale.stderr.toString()).toContain(lpdp);
      expect(await Bun.file(existing).text()).toBe(approved);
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
      const estimate = await Bun.file(join(output, 'v1', version, csc + '.json')).json();
      expect(estimate.card.catalog.rounds).toBeUndefined();
      expect(
        (await Bun.file(join(output, 'v1', version, 'lpdp.json')).json()).opportunity.rounds,
      ).toBeUndefined();
      const clarendon = Bun.file(join(catalog, 'scholarships/clarendon/opportunity.yaml'));
      await Bun.write(
        clarendon,
        (await clarendon.text()).replace('oxford-graduate', 'missing-admission'),
      );
      const invalid = Bun.spawnSync(command);
      expect(invalid.exitCode).not.toBe(0);
      expect(invalid.stderr.toString()).toContain(
        'Expected related Admission Opportunity: missing-admission',
      );
    }),
  20000,
);
