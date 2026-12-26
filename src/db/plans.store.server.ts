import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc, sql, inArray } from 'drizzle-orm';
import { opportunities, plans, awards, awardSubject } from './schema';
import { catalogSnapshot, snapshot, type CatalogLookup, type TargetChange } from '../features/plans/catalog-target';
import { opportunitySource } from '../features/catalog/source';
import { storedPrivateSource, countryChoices } from '../features/private-opportunities/private-opportunity';
import { preparationProgress, levelInfo, type CheckKey } from '../features/plans/preparation';

// The caller must derive studentId from requireSession, never from RPC input.
export async function selectPlans(binding: D1Database, studentId: string, planId?: string, lookup?: CatalogLookup) {
  const db = drizzle(binding);
  const [rows, earned] = await db.batch([
    db.select({ plan: plans, active: opportunities.active, current: sql`${opportunities.source}`.mapWith(opportunities.source).as('current_source'), currentLogo: sql<string>`${opportunities.logoPath}`.as('current_logo'), country: sql`${opportunities.countrySource}`.mapWith(opportunities.countrySource).as('current_country') })
      .from(plans).leftJoin(opportunities, eq(plans.opportunityId, opportunities.id))
      .where(and(eq(plans.studentId, studentId), planId ? eq(plans.id, planId) : undefined))
      .orderBy(desc(plans.createdAt), plans.id),
    db.select({ key: awards.key }).from(awards).where(eq(awards.studentId, studentId)),
  ]);
  const keys = new Set(earned.map(award => award.key));
  return Promise.all(rows.map(async ({ plan, active, current, currentLogo, country }) => {
    const isPrivate = plan.opportunityId.startsWith('manual-');
    const saved = !isPrivate && 'kind' in plan.lastSource ? catalogSnapshot.parse(plan.lastSource) : null;
    const card = saved ? await lookup?.(plan.opportunityId) : undefined;
    const live = card && card.catalogSummary?.kind === saved?.kind ? card : undefined;
    const rounds = live?.catalog?.rounds?.map(({ id, name }) => ({ id, name })) ?? [];
    const round = rounds.find(round => round.id === saved?.round?.id);
    const target = live ? snapshot(live, round ?? saved?.round) : saved;
    const source = target
      ? { ...target, type: target.kind === 'scholarship' ? 'scholarship' as const : 'university' as const, en: target }
      : isPrivate ? storedPrivateSource.parse(plan.lastSource) : opportunitySource.parse(current ?? plan.lastSource);
    const privateCountry = isPrivate ? countryChoices.find(country => country.id === source.country) : null;
    return {
      id: plan.id, opportunityId: plan.opportunityId, state: plan.state, archived: plan.archived, targetDate: plan.targetDate, submittedAt: plan.submittedAt,
      kind: target?.kind, round: target?.round, roundUnavailable: Boolean(saved?.round && !round),
      admissions: live?.catalog?.admissions ?? [], rounds,
      isPrivate, unavailable: target ? !live : !isPrivate && !active, privateVersion: plan.privateVersion,
      source: { name: source.name, provider: source.provider, summary: source.summary, country: source.country, type: source.type, levels: source.levels, url: source.url, en: { provider: source.en.provider, summary: source.en.summary } },
      country: target ? { id: target.country, en: target.countryName } : { id: privateCountry?.name ?? country?.name ?? source.country, en: privateCountry?.en ?? country?.en ?? source.country },
      logoPath: target ? live?.logoPath ?? plan.logoPath : isPrivate ? plan.logoPath : currentLogo ?? plan.logoPath, checks: plan.checks, notes: plan.notes, notesVersion: plan.notesVersion,
      progress: preparationProgress(plan.checks, plan.state),
      awardedChecks: Object.fromEntries(Object.keys(plan.checks).map(key => [key, keys.has(`check:${saved ? 'plan:' + plan.id : plan.opportunityId}:${key}`)])),
    };
  }));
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
export async function saveCatalogPlans(binding: D1Database, studentId: string, opportunityIds: string[], comparison = false, lookup?: CatalogLookup) {
  const db = drizzle(binding);
  // Only legacy store callers can reopen a private or retired Plan through this path.
  if (lookup && opportunityIds.some(id => id.startsWith('manual-'))) return null;
  const existing = lookup ? [] : await db.select({ opportunityId: plans.opportunityId }).from(plans)
    .where(and(eq(plans.studentId, studentId), inArray(plans.opportunityId, opportunityIds)));
  const published = await Promise.all(opportunityIds.map(id => lookup?.(id)));
  const legacyIds = opportunityIds.filter((id, i) => !published[i] && !id.startsWith('manual-'));
  const legacy = legacyIds.length ? await db.select().from(opportunities).where(and(eq(opportunities.active, true), inArray(opportunities.id, legacyIds))) : [];
  const catalog = [
    ...legacy.map(row => ({ id: row.id, source: opportunitySource.parse(row.source), logoPath: row.logoPath })),
    ...published.flatMap(card => card ? [{ id: card.id, source: snapshot(card), logoPath: card.logoPath }] : []),
  ];
  if (opportunityIds.some(id => !existing.some(plan => plan.opportunityId === id) && !catalog.some(row => row.id === id))) return null;
  const now = new Date().toISOString();
  const inserts = catalog.map(opportunity => db.insert(plans).values({
    id: crypto.randomUUID(), studentId, opportunityId: opportunity.id,
    lastSource: opportunity.source, logoPath: opportunity.logoPath, createdAt: now,
  }).onConflictDoNothing({ target: [plans.studentId, plans.opportunityId] }));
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
  const saved = await selectPlans(binding, studentId, undefined, lookup);
  const selected = opportunityIds.flatMap(id => saved.filter(plan => plan.opportunityId === id));
  return selected.length === opportunityIds.length ? { plans: selected, gained } : null;
}

export async function changeCatalogTarget(binding: D1Database, studentId: string, input: TargetChange, lookup: CatalogLookup) {
  const { planId, opportunityId, roundId } = input;
  const [plan] = await drizzle(binding).select().from(plans).where(and(eq(plans.studentId, studentId), eq(plans.id, planId)));
  if (!plan || plan.opportunityId.startsWith('manual-')) return false;
  const saved = catalogSnapshot.safeParse(plan.lastSource);
  if (!saved.success) return false;
  const current = await lookup(plan.opportunityId);
  if (current?.catalogSummary?.kind !== saved.data.kind) return false;
  const same = opportunityId === plan.opportunityId;
  const next = same ? current : await lookup(opportunityId);
  if (!next || (!same && (saved.data.kind !== 'university' || next.catalogSummary?.kind !== 'admission' ||
    !current.catalog?.admissions?.some(admission => admission.id === opportunityId)))) return false;
  const round = next.catalog?.rounds?.find(round => round.id === roundId);
  if (roundId !== undefined && !round) return false;
  // Compare the saved target in the write; a competing refinement or duplicate must not replace either Plan.
  const result = await binding.prepare(`UPDATE OR IGNORE plans SET opportunity_id=?, last_source=?, logo_path=?
    WHERE student_id=? AND id=? AND opportunity_id=? AND last_source=?`)
    .bind(opportunityId, JSON.stringify(snapshot(next, round)), next.logoPath, studentId, planId, plan.opportunityId, JSON.stringify(plan.lastSource)).run();
  return result.meta.changes === 1;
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
      key: sql<string>`'check:' || ${awardSubject} || ':' || ${key}`.as('key'),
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
