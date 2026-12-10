import { sqliteTable, text, check } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import type { OpportunitySource, CountrySource } from '../features/catalog/source';

export const catalogDocuments = sqliteTable('catalog_documents', {
  id: text('id').primaryKey(),
  source: text('source', { mode: 'json' }).$type<unknown>().notNull(),
});

export const opportunities = sqliteTable('catalog_opportunities', {
  id: text('id').primaryKey(),
  source: text('source', { mode: 'json' }).$type<OpportunitySource>().notNull(),
  countrySource: text('country_source', { mode: 'json' }).$type<CountrySource>().notNull(),
  calendarSource: text('calendar_source', { mode: 'json' }).$type<unknown[]>().notNull(),
  catalogMeta: text('catalog_meta', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  sources: text('sources', { mode: 'json' }).$type<unknown[]>().notNull(),
  logoPath: text('logo_path').notNull(),
}, table => [check('source_id_matches', sql`json_extract(${table.source}, '$.id') = ${table.id}`)]);
