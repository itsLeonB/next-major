import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc, sql, inArray } from 'drizzle-orm';
import { opportunities, plans, awards } from './schema';
import { opportunitySource, publishedPlanSource } from '../features/catalog/source';
import { staticCatalog } from '../features/catalog/static-catalog';
import { storedPrivateSource, countryChoices } from '../features/private-opportunities/private-opportunity';
import { preparationProgress, levelInfo, type CheckKey } from '../features/plans/preparation';

const published = new Map(staticCatalog.filter(card => !card.id.startsWith('manual-')).map(card => [card.id, card]));

// The caller must derive studentId from requireSession, never from RPC input.
export async function selectPlans(binding: D1Database, studentId: string, planId?: string) {
  const db = drizzle(binding);
  const [rows, earned] = await db.batch([
    db.select({ plan: plans, active: opportunities.active, current: sql`${opportunities.source}`.mapWith(opportunities.source).as('current_source'), currentLogo: sql<string>`${opportunities.logoPath}`.as('current_logo'), country: sql`${opportunities.countrySource}`.mapWith(opportunities.countrySource).as('current_country') })
      .from(plans).leftJoin(opportunities, eq(plans.opportunityId, opportunities.id))
      .where(and(eq(plans.studentId, studentId), planId ? eq(plans.id, planId) : undefined))
      .orderBy(desc(plans.createdAt), plans.id),
    db.select({ key: awards.key }).from(awards).where(eq(awards.studentId, studentId)),
  ]);
  const keys = new Set(earned.map(award => award.key));
  return rows.map(({ plan, active, current, currentLogo, country }) => {
    const isPrivate = plan.opportunityId.startsWith('manual-');
    const card = published.get(plan.opportunityId);
    const snapshot = card ?? (!isPrivate && !active && 'countryID' in plan.lastSource ? publishedPlanSource.parse(plan.lastSource) : undefined);
    const source = snapshot ? { ...snapshot, country: snapshot.countryID, en: snapshot }
      : isPrivate ? storedPrivateSource.parse(plan.lastSource) : opportunitySource.parse(current ?? plan.lastSource);
    const privateCountry = isPrivate ? countryChoices.find(country => country.id === source.country) : null;
    return {
      id: plan.id, opportunityId: plan.opportunityId, state: plan.state, archived: plan.archived, targetDate: plan.targetDate, submittedAt: plan.submittedAt,
      isPrivate, unavailable: !isPrivate && !card && !active, privateVersion: plan.privateVersion,
      source: { name: source.name, provider: source.provider, summary: source.summary, country: source.country, type: source.type, levels: source.levels, url: source.url, en: { provider: source.en.provider, summary: source.en.summary } },
      country: { id: snapshot?.country ?? privateCountry?.name ?? country?.name ?? source.country, en: snapshot?.country ?? privateCountry?.en ?? country?.en ?? source.country },
      logoPath: card?.logoPath ?? (isPrivate || snapshot ? plan.logoPath : currentLogo ?? plan.logoPath), checks: plan.checks, notes: plan.notes, notesVersion: plan.notesVersion,
      progress: preparationProgress(plan.checks, plan.state),
      awardedChecks: Object.fromEntries(Object.keys(plan.checks).map(key => [key, keys.has(`check:${plan.opportunityId}:${key}`)])),
    };
  });
}
export async function readProgress(binding: D1Database, studentId: string) {
  const db = drizzle(binding);
  const [rows, active] = await db.batch([
    db.select({ key: awards.key, points: awards.points }).from(awards).where(eq(awards.studentId, studentId)),
    db.select({ checks: plans.checks, state: plans.state }).from(plans).where(and(eq(plans.studentId, studentId), eq(plans.archived, false))),
  ]);
  return {
    ...levelInfo(rows.reduce((sum, award) => sum + award.points, 0)), compared: rows.some(award => award.key === 'comparison'),
    requirementsReviewed: active.some(plan => plan.checks.eligibility), preparationReady: active.some(plan => preparationProgress(plan.checks, 'saved').ready), submissionRecorded: active.some(plan => plan.state === 'submitted'),
  };
}
export async function saveCatalogPlans(binding: D1Database, studentId: string, opportunityIds: string[], comparison = false) {
  const db = drizzle(binding);
  const existing = await db.select().from(plans).where(and(eq(plans.studentId, studentId), inArray(plans.opportunityId, opportunityIds)));
  const legacyIds = opportunityIds.filter(id => !published.has(id) && !id.startsWith('manual-'));
  const legacy = legacyIds.length ? await db.select().from(opportunities).where(and(eq(opportunities.active, true), inArray(opportunities.id, legacyIds))) : [];
  const now = new Date().toISOString();
  const inserts = [];
  for (const opportunityId of opportunityIds) {
    if (existing.some(plan => plan.opportunityId === opportunityId)) continue;
    const opportunity = published.get(opportunityId) ?? legacy.find(row => row.id === opportunityId);
    if (!opportunity) return null;
    inserts.push(db.insert(plans).values({
      id: crypto.randomUUID(), studentId, opportunityId, createdAt: now, logoPath: opportunity.logoPath,
      lastSource: 'source' in opportunity ? opportunitySource.parse(opportunity.source) : publishedPlanSource.parse(opportunity),
    }).onConflictDoNothing({ target: [plans.studentId, plans.opportunityId] }));
  }
  const restore = db.update(plans).set({ archived: false }).where(and(eq(plans.studentId, studentId), inArray(plans.opportunityId, opportunityIds), eq(plans.archived, true)));
  let gained = 0;
  if (comparison) {
    const [, earned] = await db.batch([
      restore,
      db.insert(awards).values({ studentId, key: 'comparison', points: 20, createdAt: now }).onConflictDoNothing({ target: [awards.studentId, awards.key] }).returning({ points: awards.points }),
      ...inserts,
    ]);
    gained = earned[0]?.points ?? 0;
  } else await db.batch([restore, ...inserts]);
  const saved = await selectPlans(binding, studentId);
  return { plans: opportunityIds.map(id => saved.find(plan => plan.opportunityId === id)!), gained };
}

export async function recordCheck(binding: D1Database, studentId: string, planId: string, key: CheckKey, checked: boolean) {
  const db = drizzle(binding);
  const owner = and(eq(plans.studentId, studentId), eq(plans.id, planId));
  const checks = sql`json_set(${plans.checks}, ${'$.' + key}, json(${JSON.stringify(checked)}))`;
  const update = db.update(plans).set({ checks, state: sql`CASE WHEN ${plans.state} = 'submitted' THEN 'submitted' WHEN EXISTS (SELECT 1 FROM json_each(${checks}) WHERE value = 1) THEN 'preparing' ELSE 'saved' END` }).where(owner).returning({ id: plans.id });
  if (!checked) return { found: (await update).length > 0, gained: 0 };
  const points = key === 'eligibility' ? 25 : 10;
  const [updated, earned] = await db.batch([
    update,
    db.insert(awards).select(db.select({
      studentId: plans.studentId,
      key: sql<string>`'check:' || ${plans.opportunityId} || ':' || ${key}`.as('key'),
      points: sql<number>`${points}`.as('points'), createdAt: sql<string>`${new Date().toISOString()}`.as('created_at'),
    }).from(plans).where(and(owner, sql`json_extract(${plans.checks}, ${'$.' + key}) = 1`)))
      .onConflictDoNothing({ target: [awards.studentId, awards.key] }).returning({ points: awards.points }),
  ]);
  return { found: updated.length > 0, gained: earned[0]?.points ?? 0 };
}
export async function writeNotes(binding: D1Database, studentId: string, planId: string, notes: string, version: number) {
  const db = drizzle(binding);
  const owner = and(eq(plans.studentId, studentId), eq(plans.id, planId));
  const [written] = await db.update(plans).set({ notes, notesVersion: sql`${plans.notesVersion} + 1` })
    .where(and(owner, eq(plans.notesVersion, version))).returning({ notes: plans.notes, version: plans.notesVersion });
  if (written) return { status: 'saved' as const, ...written };
  const [current] = await db.select({ notes: plans.notes, version: plans.notesVersion }).from(plans).where(owner);
  return current ? { status: 'conflict' as const, ...current } : null;
}
