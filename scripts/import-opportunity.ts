import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import { getPlatformProxy } from 'wrangler';
import { z } from 'zod';
import { opportunities, catalogDocuments } from '../src/db/schema';
import { opportunitySource, countrySource, sourceID, httpsURL } from '../src/features/catalog/source';
import programs from '../assets/programs.json' with { type: 'json' };
import countries from '../assets/countries.json' with { type: 'json' };
import calendar from '../assets/calendar_events.json' with { type: 'json' };
import catalogMeta from '../assets/catalog_meta.json' with { type: 'json' };
import scholarshipSources from '../assets/scholarship_sources.json' with { type: 'json' };
import universitySources from '../assets/university_sources.json' with { type: 'json' };
import universities from '../assets/universities.json' with { type: 'json' };
import findings from '../assets/scholarship_calendar_findings.json' with { type: 'json' };
import research from '../assets/programs_research.json' with { type: 'json' };
import { staticLogo } from './catalog-assets';
import { calendarSource } from '../src/features/calendar/calendar-source';

export const reviewedCatalog = { programs, countries, calendar, catalogMeta, scholarshipSources, universitySources, universities, findings, research };
const historyOpportunity = z.looseObject({
  id: sourceID, official_url: httpsURL, source_url: httpsURL, verified_on: z.iso.date(),
  logo_url: httpsURL.optional(), admissions_url: httpsURL.optional(), graduate_admissions_url: httpsURL.optional(),
  logo_source_url: httpsURL.optional(), deadline: z.iso.date().nullable(),
});
const dataset = z.object({
  programs: z.array(opportunitySource).min(1), countries: z.record(sourceID, countrySource),
  calendar: z.array(calendarSource),
  catalogMeta: z.looseObject({ checkedAt: z.iso.date(), rankingsCheckedAt: z.iso.date(), qsSource: httpsURL,
    qsListSource: httpsURL, qsCorrectionSource: httpsURL, theSource: httpsURL }),
  scholarshipSources: z.array(z.looseObject({ programId: sourceID, urls: z.array(httpsURL), checkedAt: z.iso.date() })),
  universitySources: z.looseObject({ checkedAt: z.iso.date(), rankingsCheckedAt: z.iso.date(), globalSource: httpsURL,
    rankingSource: httpsURL, releaseCorrections: httpsURL, qsWorkbook: httpsURL, qsWorkbookMirror: httpsURL, the2027Source: httpsURL,
    sources: z.array(z.looseObject({ id: sourceID, officialUrl: httpsURL, checkedAt: z.iso.date(),
      ror: httpsURL.optional(), qsSource: httpsURL.optional(), theSource: httpsURL.optional(), logoSource: httpsURL })) }),
  universities: z.array(opportunitySource),
  findings: z.looseObject({ createdAt: z.iso.date(), pdf: z.looseObject({ creationDate: z.iso.date() }) }),
  research: z.looseObject({ checked_on: z.iso.date(), programs: z.array(historyOpportunity),
    alternative_programs: z.array(historyOpportunity), extra_universities: z.array(historyOpportunity),
    institution_logos: z.record(sourceID, z.looseObject({ url: httpsURL, official_url: httpsURL })) }),
});
function unique(ids: string[], label: string) {
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate ${label} ID`);
}

// Validate the complete publication before issuing any D1 write.
export async function importOpportunity(binding: D1Database, input: unknown = reviewedCatalog) {
  const data = dataset.parse(input);
  unique(data.programs.map(p => p.id), 'Opportunity');
  if (data.programs.some(p => p.id.startsWith('manual-'))) throw new Error('Private Opportunity IDs cannot enter the Catalog');
  unique(data.calendar.map(p => p.id), 'calendar');
  unique(data.scholarshipSources.map(p => p.programId), 'scholarship source');
  unique(data.universitySources.sources.map(p => p.id), 'university source');
  unique(data.universities.map(p => p.id), 'university');
  unique([...data.research.programs, ...data.research.alternative_programs, ...data.research.extra_universities].map(p => p.id), 'research');
  const ids = new Set(data.programs.map(p => p.id));
  // Research is source history: its NUS record is not part of the current Catalog.
  for (const id of [...data.calendar.map(e => e.programId), ...data.scholarshipSources.map(s => s.programId), ...data.universitySources.sources.map(s => s.id), ...data.universities.map(p => p.id)]) {
    if (!ids.has(id)) throw new Error(`Missing Opportunity reference: ${id}`);
  }
  const rows = data.programs.map(source => {
    const country = data.countries[source.country];
    if (!country) throw new Error(`Missing country reference: ${source.country}`);
    const logo = staticLogo(source.logo);
    return { id: source.id, active: true, source, countrySource: country, calendarSource: data.calendar.filter(event => event.programId === source.id),
      catalogMeta: data.catalogMeta, sources: [...data.scholarshipSources.filter(item => item.programId === source.id), ...data.universitySources.sources.filter(item => item.id === source.id)],
      logoPath: logo.path };
  });
  const db = drizzle(binding);
  // Keep retired rows (including translated country/source labels) for existing Plans.
  const retire = db.update(opportunities).set({ active: false });
  const writes = [];
  // Ten rows stay below D1's 100 bound-parameter limit. One batch commits all statements atomically.
  for (let offset = 0; offset < rows.length; offset += 10) {
    writes.push(db.insert(opportunities).values(rows.slice(offset, offset + 10)).onConflictDoUpdate({ target: opportunities.id, set: {
      active: sql`excluded.active`, source: sql`excluded.source`, countrySource: sql`excluded.country_source`, calendarSource: sql`excluded.calendar_source`,
      catalogMeta: sql`excluded.catalog_meta`, sources: sql`excluded.sources`, logoPath: sql`excluded.logo_path`,
    } }));
  }
  const { programs: _programs, ...documents } = data;
  writes.push(db.insert(catalogDocuments).values(Object.entries({ ...documents, opportunityOrder: data.programs.map(p => p.id) }).map(([id, source]) => ({ id, source }))).onConflictDoUpdate({ target: catalogDocuments.id, set: { source: sql`excluded.source` } }));
  await db.batch([retire, ...writes]);
}

if (import.meta.main) {
  const proxy = await getPlatformProxy<Env>({ persist: { path: '.wrangler/state/v3' } });
  try { await importOpportunity(proxy.env.DB); console.log(`Imported ${programs.length} reviewed Opportunities into local D1.`); }
  finally { await proxy.dispose(); }
}
