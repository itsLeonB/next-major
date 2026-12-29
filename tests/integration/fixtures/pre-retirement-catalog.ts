import programs from '../../../docs/research/catalog-archive/programs.json' with { type: 'json' };
import countries from '../../../assets/countries.json' with { type: 'json' };
export async function seedPreRetirementCatalog(db: D1Database) {
  const source = programs.find((p) => p.id === 'mext')!;
  await db
    .prepare(
      'INSERT INTO catalog_opportunities (id, source, country_source, calendar_source, catalog_meta, sources, logo_path) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(
      source.id,
      JSON.stringify(source),
      JSON.stringify(countries.japan),
      '[]',
      '{}',
      '[]',
      '/assets/logos/mext.png',
    )
    .run();
}
