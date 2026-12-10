import { sqliteTable, text, integer, check, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import type { OpportunitySource, CountrySource } from '../features/catalog/source';
import { emptyChecks, type Checks } from '../features/plans/preparation';
import type { PrivateSource } from '../features/private-opportunities/private-opportunity';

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

export const plans = sqliteTable('plans', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  opportunityId: text('opportunity_id').notNull(),
  lastSource: text('last_source', { mode: 'json' }).$type<OpportunitySource | PrivateSource>().notNull(),
  targetDate: text('target_date').notNull().default(''),
  privateVersion: integer('private_version').notNull().default(0),
  logoPath: text('logo_path').notNull(),
  state: text('state', { enum: ['saved', 'preparing', 'submitted'] }).notNull().default('saved'),
  archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  checks: text('checks', { mode: 'json' }).$type<Checks>().notNull().default(emptyChecks),
  notes: text('notes').notNull().default(''),
  notesVersion: integer('notes_version').notNull().default(0),
}, table => [
  uniqueIndex('plans_student_opportunity').on(table.studentId, table.opportunityId),
  check('plans_state', sql`${table.state} IN ('saved', 'preparing', 'submitted')`),
  check('plans_notes_length', sql`length(${table.notes}) <= 5000`),
  check('plans_notes_version', sql`${table.notesVersion} >= 0`),
]);

export const awards = sqliteTable('awards', {
  studentId: text('student_id').notNull(),
  key: text('key').notNull(),
  points: integer('points').notNull(),
  createdAt: text('created_at').notNull(),
}, table => [
  uniqueIndex('awards_student_key').on(table.studentId, table.key),
  check('awards_points', sql`${table.points} > 0 AND ${table.points} <= 100`),
]);
