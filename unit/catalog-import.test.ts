import { test, expect } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { importOpportunity } from '../scripts/import-opportunity';
import programs from '../assets/programs.json' with { type: 'json' };
import countries from '../assets/countries.json' with { type: 'json' };
import calendar from '../assets/calendar_events.json' with { type: 'json' };
import metadata from '../assets/catalog_meta.json' with { type: 'json' };
import sources from '../assets/scholarship_sources.json' with { type: 'json' };

test('the local import preserves the real Opportunity and is safe to repeat', async () => {
  const path = await mkdtemp(join(tmpdir(), 'nextmajor-d1-'));
  const migrate = () => {
    const result = Bun.spawnSync(['bunx', 'wrangler', 'd1', 'migrations', 'apply', 'nextmajor-local', '--local', '--persist-to', path, '--force']);
    expect(result.exitCode).toBe(0);
  };
  migrate();
  const proxy = await getPlatformProxy<Env>({ persist: { path: join(path, 'v3') } });
  try {
    await importOpportunity(proxy.env.DB);
    migrate();
    await importOpportunity(proxy.env.DB);
    const result = await proxy.env.DB.prepare('SELECT * FROM catalog_opportunities').all<{ id: string; source: string; country_source: string; calendar_source: string; catalog_meta: string; sources: string }>();
    expect(result.results).toHaveLength(1);
    const row = result.results[0]!;
    const opportunity = programs.find(p => p.id === 'mext')!;
    expect(row.id).toBe(opportunity.id);
    expect(JSON.parse(row.source)).toEqual(opportunity);
    expect(JSON.parse(row.country_source)).toEqual(countries.japan);
    expect(JSON.parse(row.calendar_source)).toEqual(calendar.filter(event => event.programId === opportunity.id));
    expect(JSON.parse(row.catalog_meta)).toEqual(metadata);
    expect(JSON.parse(row.sources)).toEqual(sources.filter(item => item.programId === opportunity.id));
  } finally {
    await proxy.dispose();
    await rm(path, { recursive: true, force: true });
  }
}, 30_000);
