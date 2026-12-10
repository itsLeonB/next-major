import { test, expect } from 'bun:test';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { importOpportunity, reviewedCatalog } from '../scripts/import-opportunity';
import programs from '../assets/programs.json' with { type: 'json' };
import countries from '../assets/countries.json' with { type: 'json' };
import calendar from '../assets/calendar_events.json' with { type: 'json' };
import metadata from '../assets/catalog_meta.json' with { type: 'json' };
import sources from '../assets/scholarship_sources.json' with { type: 'json' };
import universitySources from '../assets/university_sources.json' with { type: 'json' };
import logos from '../assets/logos_embedded.json' with { type: 'json' };

test('the maintainer import preserves the full reviewed Catalog and is safe to repeat', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-d1-'));
  const migrate = () => {
    const result = Bun.spawnSync(['bunx', 'wrangler', 'd1', 'migrations', 'apply', 'nextmajor-local', '--local', '--persist-to', path, '--force']);
    expect(result.exitCode).toBe(0);
  };
  migrate();
  const proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  try {
    await expect(importOpportunity(proxy.env.DB, { ...reviewedCatalog, calendar: [...calendar, calendar[0]] })).rejects.toThrow('Duplicate calendar ID');
    expect((await proxy.env.DB.prepare('SELECT id FROM catalog_opportunities').all()).results).toEqual([]);
    expect((await proxy.env.DB.prepare('SELECT id FROM catalog_documents').all()).results).toEqual([]);
    await importOpportunity(proxy.env.DB);
    migrate();
    await importOpportunity(proxy.env.DB);
    expect(Bun.spawnSync(['bun', 'run', 'assets']).exitCode).toBe(0);
    const result = await proxy.env.DB.prepare('SELECT * FROM catalog_opportunities ORDER BY id').all<{ id: string; source: string; country_source: string; calendar_source: string; catalog_meta: string; sources: string; logo_path: string }>();
    expect(result.results.map(row => row.id)).toEqual(programs.map(p => p.id).sort());
    for (const row of result.results) {
      const opportunity = programs.find(p => p.id === row.id)!;
      expect(JSON.parse(row.source)).toEqual(opportunity);
      expect(JSON.parse(row.country_source)).toEqual(countries[opportunity.country as keyof typeof countries]);
      expect(JSON.parse(row.calendar_source)).toEqual(calendar.filter(event => event.programId === row.id));
      expect(JSON.parse(row.catalog_meta)).toEqual(metadata);
      expect(JSON.parse(row.sources)).toEqual([...sources.filter(item => item.programId === row.id), ...universitySources.sources.filter(item => item.id === row.id)]);
      expect(row.logo_path).toStartWith('/assets/logos/' + opportunity.logo);
      const uri = logos[opportunity.logo as keyof typeof logos].data_uri;
      expect(await readFile('public' + row.logo_path)).toEqual(Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64'));
      expect(row.logo_path).toMatch(/\.(?:png|jpg|jpeg|svg|webp)$/);
      expect(row.source).not.toContain('data:image');
    }
    const documents = await proxy.env.DB.prepare('SELECT * FROM catalog_documents').all<{ id: string; source: string }>();
    const { programs: _programs, ...expectedDocuments } = reviewedCatalog;
    expect(Object.fromEntries(documents.results.map(row => [row.id, JSON.parse(row.source)]))).toEqual({ ...expectedDocuments, opportunityOrder: programs.map(p => p.id) });
    const before = result.results;
    const invalidInputs = [
      { ...reviewedCatalog, programs: [...programs, programs[0]] },
      { ...reviewedCatalog, programs: programs.map((p, i) => i ? p : { ...p, country: 'missing-country' }) },
      { ...reviewedCatalog, programs: programs.map((p, i) => i ? p : { ...p, logo: '../outside.png' }) },
      { ...reviewedCatalog, programs: programs.map((p, i) => i ? p : { ...p, url: 'javascript:alert(1)' }) },
      { ...reviewedCatalog, programs: programs.map((p, i) => i ? p : { ...p, en: { ...p.en, requirements: [] } }) },
      { ...reviewedCatalog, programs: programs.map((p, i) => i ? p : { ...p, levels: [] }) },
      ...[
        { end: '2026-01-01' }, { start: '2026-02-30' }, { year: 2027 }, { datePrecision: 'month' },
        { kind: 'reference', months: [] }, { kind: 'reference', months: [0, 13] },
        { kind: 'reference', months: [4, 4] }, { kind: 'reference', months: [4], datePrecision: 'day' },
        { year: 2201 }, { sourceUrl: 'https://user:password@example.com/' },
      ].map(patch => ({ ...reviewedCatalog, calendar: [{ ...calendar[0], ...patch }] })),
      { ...reviewedCatalog, calendar: [...calendar, calendar[0]] },
      { ...reviewedCatalog, calendar: [{ ...calendar[0], programId: 'missing-opportunity' }] },
      { ...reviewedCatalog, scholarshipSources: [{ ...sources[0], programId: 'missing-opportunity' }] },
      { ...reviewedCatalog, research: { ...reviewedCatalog.research, programs: [...reviewedCatalog.research.programs, reviewedCatalog.research.programs[0]] } },
      { ...reviewedCatalog, universitySources: { ...universitySources, sources: [{ ...universitySources.sources[0], id: 'missing-opportunity' }] } },
    ];
    for (const invalid of invalidInputs) {
      await expect(importOpportunity(proxy.env.DB, invalid)).rejects.toThrow();
      expect((await proxy.env.DB.prepare('SELECT * FROM catalog_opportunities ORDER BY id').all()).results).toEqual(before);
      expect((await proxy.env.DB.prepare('SELECT * FROM catalog_documents ORDER BY id').all()).results).toEqual([...documents.results].sort((a, b) => a.id.localeCompare(b.id)));
    }
  } finally {
    await proxy.dispose();
    await rm(path, { recursive: true, force: true });
  }
}, 60_000);
