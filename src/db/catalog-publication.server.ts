import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { sql } from 'drizzle-orm';
import { opportunities, catalogDocuments } from './schema';

export async function publishCatalog(binding: D1Database, rows: (typeof opportunities.$inferInsert)[], documents: Record<string, unknown>) {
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
  writes.push(db.insert(catalogDocuments).values(Object.entries(documents).map(([id, source]) => ({ id, source }))).onConflictDoUpdate({ target: catalogDocuments.id, set: { source: sql`excluded.source` } }));
  await db.batch([retire, ...writes]);
}
