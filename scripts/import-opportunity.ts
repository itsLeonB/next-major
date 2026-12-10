import { drizzle } from 'drizzle-orm/d1';
import { getPlatformProxy } from 'wrangler';
import { opportunities } from '../src/db/schema';
import { opportunitySource, countrySource } from '../src/features/catalog/source';
import programs from '../assets/programs.json' with { type: 'json' };
import countries from '../assets/countries.json' with { type: 'json' };
import calendar from '../assets/calendar_events.json' with { type: 'json' };
import catalogMeta from '../assets/catalog_meta.json' with { type: 'json' };
import sources from '../assets/scholarship_sources.json' with { type: 'json' };

// This first slice publishes MEXT only; the complete Catalog import is ticket #3.
export async function importOpportunity(binding: D1Database) {
  const source = opportunitySource.parse(programs.find(program => program.id === 'mext'));
  const country = countrySource.parse(countries[source.country as keyof typeof countries]);
  const row = { id: source.id, source, countrySource: country,
    calendarSource: calendar.filter(event => event.programId === source.id),
    catalogMeta, sources: sources.filter(item => item.programId === source.id), logoPath: '/assets/logos/mext.png' };
  await drizzle(binding).insert(opportunities).values(row).onConflictDoUpdate({ target: opportunities.id, set: row });
}

if (import.meta.main) {
  const proxy = await getPlatformProxy<Env>({ persist: { path: '.wrangler/state/v3' } });
  try { await importOpportunity(proxy.env.DB); console.log('Imported MEXT into local D1.'); }
  finally { await proxy.dispose(); }
}
