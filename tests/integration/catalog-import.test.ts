import { test, expect } from 'bun:test';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { importOpportunity, reviewedCatalog } from '../../scripts/import-opportunity';
import programs from '../../assets/programs.json' with { type: 'json' };
import countries from '../../assets/countries.json' with { type: 'json' };
import calendar from '../../assets/calendar_events.json' with { type: 'json' };
import metadata from '../../assets/catalog_meta.json' with { type: 'json' };
import sources from '../../assets/scholarship_sources.json' with { type: 'json' };
import universitySources from '../../assets/university_sources.json' with { type: 'json' };
import logos from '../../assets/logos_embedded.json' with { type: 'json' };

test('the maintainer import preserves the full reviewed Catalog and is safe to repeat', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-d1-'));
  const migrate = () => {
    const result = Bun.spawnSync(['bunx', 'wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', path, '--force']);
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
      { ...reviewedCatalog, programs: programs.map((p, i) => i ? p : { ...p, id: 'manual-shared' }) },
      { ...reviewedCatalog, catalogMeta: { ...reviewedCatalog.catalogMeta, checkedAt: '2026-02-30' } },
      { ...reviewedCatalog, catalogMeta: { ...reviewedCatalog.catalogMeta, qsSource: 'javascript:alert(1)' } },
      { ...reviewedCatalog, universitySources: { ...universitySources, globalSource: 'https://user:password@example.com/' } },
      { ...reviewedCatalog, findings: { ...reviewedCatalog.findings, pdf: { ...reviewedCatalog.findings.pdf, creationDate: '2026-02-30' } } },
      { ...reviewedCatalog, research: { ...reviewedCatalog.research, programs: reviewedCatalog.research.programs.map((p, i) => i ? p : { ...p, verified_on: '2026-02-30' }) } },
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
    const candidate = structuredClone(reviewedCatalog);
    candidate.programs.forEach(p => { p.name = 'Uncommitted ' + p.name; });
    candidate.calendar[0]!.note.en = 'Uncommitted source note';
    const first = candidate.programs[0]!;
    const last = candidate.programs.at(-1)!;
    // These conditions prove earlier statements really wrote before the real SQLite failure.
    for (const trigger of [
      `CREATE TRIGGER reject_late_row BEFORE UPDATE OF source ON catalog_opportunities WHEN NEW.id = '${last.id}' AND json_extract((SELECT source FROM catalog_opportunities WHERE id = '${first.id}'), '$.name') = '${first.name}' BEGIN SELECT RAISE(ABORT, 'import failed after Opportunity writes'); END`,
      `CREATE TRIGGER reject_documents BEFORE UPDATE ON catalog_documents WHEN NEW.id = 'countries' AND json_extract((SELECT source FROM catalog_opportunities WHERE id = '${last.id}'), '$.name') = '${last.name.replaceAll("'", "''")}' BEGIN SELECT RAISE(ABORT, 'import failed after all Opportunity writes'); END`,
    ]) {
      await proxy.env.DB.prepare(trigger).run();
      await expect(importOpportunity(proxy.env.DB, candidate)).rejects.toThrow('import failed after');
      expect((await proxy.env.DB.prepare('SELECT * FROM catalog_opportunities ORDER BY id').all()).results).toEqual(before);
      expect((await proxy.env.DB.prepare('SELECT * FROM catalog_documents ORDER BY id').all()).results).toEqual([...documents.results].sort((a, b) => a.id.localeCompare(b.id)));
      await proxy.env.DB.prepare('DROP TRIGGER ' + (trigger.includes('reject_late_row') ? 'reject_late_row' : 'reject_documents')).run();
    }
    await importOpportunity(proxy.env.DB, candidate);
    expect((await proxy.env.DB.prepare('SELECT source FROM catalog_opportunities WHERE id = ?').bind(first.id).first<{ source: string }>())!.source).toContain(first.name);
  } finally {
    await proxy.dispose();
    await rm(path, { recursive: true, force: true });
  }
}, 60_000);
