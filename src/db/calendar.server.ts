import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { catalogDocuments, opportunities } from './schema';
import { localize } from './catalog.server';
import { countrySource, type Language } from '../features/catalog/source';
import { normalizeCalendar } from '../features/calendar/calendar-model';

export async function readCalendar(language: Language) {
  const db = drizzle(env.DB);
  const [documents, rows] = await db.batch([
    db.select().from(catalogDocuments).where(inArray(catalogDocuments.id, ['calendar', 'countries'])),
    db.select().from(opportunities).where(eq(opportunities.active, true)),
  ]);
  const events = normalizeCalendar(documents.find(document => document.id === 'calendar')?.source);
  if (new Set(events.map(event => event.id)).size !== events.length) throw new Error('Duplicate calendar ID');
  const countries = z.record(z.string(), countrySource).parse(documents.find(document => document.id === 'countries')?.source);
  const byID = new Map(rows.map(row => [row.id, row]));
  const items = events.map(event => {
    const row = byID.get(event.programId);
    if (!row) throw new Error('Calendar Opportunity unavailable');
    const p = localize(row, language);
    if (!countries[p.countryID]) throw new Error('Calendar country unavailable');
    return { id: event.id, programId: event.programId, kind: event.kind, title: event.title[language], note: event.note[language],
      sourceLabel: event.sourceLabel[language], sourceUrl: event.sourceUrl, sourcePage: event.sourcePage, checkedAt: event.checkedAt,
      year: event.year, datePrecision: event.datePrecision, start: event.start, end: event.end, months: event.months,
      opportunity: { id: p.id, name: p.name, provider: p.provider, countryID: p.countryID, country: p.country,
        logoPath: p.logoPath, logoLabel: p.logoLabel, logoDark: p.logoDark } };
  });
  return { events: items, opportunities: rows.map(row => { const p = localize(row, language); return { id: p.id, name: p.name }; }), countries: Object.entries(countries).filter(([id]) => items.some(event => event.opportunity.countryID === id)).map(([id, country]) => ({ id, name: language === 'en' ? country.en : country.name })) };
}
export type PublicCalendarEvent = Awaited<ReturnType<typeof readCalendar>>['events'][number];
