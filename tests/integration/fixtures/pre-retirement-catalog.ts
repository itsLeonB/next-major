import { reviewedCatalog } from '../../../scripts/import-opportunity';

// Fixture for databases that predate retirement; the current importer needs the latest schema.
export async function seedPreRetirementCatalog(db: D1Database) {
  const source = reviewedCatalog.programs.find(p => p.id === 'mext')!;
  await db.prepare('INSERT INTO catalog_opportunities (id, source, country_source, calendar_source, catalog_meta, sources, logo_path) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(source.id, JSON.stringify(source), JSON.stringify(reviewedCatalog.countries.japan), '[]', '{}', '[]', '/assets/logos/mext.png').run();
}
