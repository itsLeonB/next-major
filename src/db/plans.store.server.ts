import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc, sql, inArray, notExists } from 'drizzle-orm';
import { plans, awards, awardSubject } from './schema';
import {
  catalogSnapshot,
  snapshot,
  type CatalogLookup,
  type TargetChange,
} from '../features/plans/catalog-target';
import { opportunitySource } from '../features/catalog/source';
import {
  storedPrivateSource,
  countryChoices,
} from '../features/private-opportunities/private-opportunity';
import {
  emptyChecks,
  preparationProgress,
  levelInfo,
  type CheckKey,
} from '../features/plans/preparation';

// The original publication (81a8a82) stored both of these as "university".
const publishedUniversityKinds = new Map<string, 'university' | 'admission'>([
  ['oxford-university', 'university'],
  ['oxford-graduate', 'admission'],
]);

function savedTarget(source: typeof plans.$inferSelect.lastSource) {
  if ('kind' in source) return catalogSnapshot.parse(source);
  if ('countryID' in source && !('en' in source)) {
    const kind =
      source.type === 'university' ? publishedUniversityKinds.get(source.id) : source.type;
    const saved = catalogSnapshot.parse({
      ...source,
      legacyAwardId: source.id,
      country: source.countryID,
      countryName: source.country,
      kind: kind ?? source.type,
    });
    // An unknown card is readable, but cannot establish a live identity.
    return { ...saved, kind };
  }
  const legacy = opportunitySource.parse(source);
  return catalogSnapshot.parse({
    ...legacy,
    legacyAwardId: legacy.id,
    kind: legacy.type,
    provider: legacy.en.provider,
    summary: legacy.en.summary,
    countryName:
      countryChoices.find((country) => country.id === legacy.country)?.en ?? legacy.country,
  });
}

// The caller must derive studentId from requireSession, never from RPC input.
export async function selectPlans(
  binding: D1Database,
  studentId: string,
  planId?: string,
  lookup?: CatalogLookup,
) {
  const db = drizzle(binding);
  const [rows, earned] = await db.batch([
    db
      .select()
      .from(plans)
      .where(and(eq(plans.studentId, studentId), planId ? eq(plans.id, planId) : undefined))
      .orderBy(desc(plans.createdAt), plans.id),
    db.select({ key: awards.key }).from(awards).where(eq(awards.studentId, studentId)),
  ]);
  return presentPlans(rows, earned, lookup);
}

async function presentPlans(
  rows: (typeof plans.$inferSelect)[],
  earned: { key: string }[],
  lookup?: CatalogLookup,
) {
  const keys = new Set(earned.map((award) => award.key));
  return Promise.all(
    rows.map(async (plan) => {
      const isPrivate = plan.opportunityId.startsWith('manual-');
      const card =
        !isPrivate && plan.lastSource.id === plan.opportunityId
          ? await lookup?.(plan.opportunityId)
          : undefined;
      const saved = isPrivate ? null : savedTarget(plan.lastSource);
      const live = saved?.kind && card?.catalogSummary?.kind === saved.kind ? card : undefined;
      const rounds = live?.catalog?.rounds?.map(({ id, name }) => ({ id, name })) ?? [];
      const round = rounds.find((round) => round.id === saved?.round?.id);
      const target = live ? snapshot(live, round ?? saved?.round) : saved;
      const source = target
        ? {
            ...target,
            type:
              target.kind === 'scholarship' ? ('scholarship' as const) : ('university' as const),
            en: target,
          }
        : storedPrivateSource.parse(plan.lastSource);
      const privateCountry = isPrivate
        ? countryChoices.find((country) => country.id === source.country)
        : null;
      return {
        id: plan.id,
        opportunityId: plan.opportunityId,
        state: plan.state,
        archived: plan.archived,
        targetDate: plan.targetDate,
        submittedAt: plan.submittedAt,
        kind: target?.kind,
        round: target?.round,
        roundUnavailable: Boolean(saved?.round && !round),
        admissions: live?.catalog?.admissions ?? [],
        rounds,
        isPrivate,
        unavailable: !isPrivate && !live,
        privateVersion: plan.privateVersion,
        source: {
          name: source.name,
          provider: source.provider,
          summary: source.summary,
          country: source.country,
          type: source.type,
          levels: source.levels,
          url: source.url,
          en: { provider: source.en.provider, summary: source.en.summary },
        },
        country: target
          ? { id: target.country, en: target.countryName }
          : {
              id: privateCountry?.name ?? source.country,
              en: privateCountry?.en ?? source.country,
            },
        logoPath: live?.logoPath ?? plan.logoPath,
        checks: plan.checks,
        notes: plan.notes,
        notesVersion: plan.notesVersion,
        progress: preparationProgress(plan.checks, plan.state),
        awardedChecks: Object.fromEntries(
          Object.keys(plan.checks).map((key) => [
            key,
            keys.has(
              `check:${saved ? (saved.legacyAwardId ?? 'plan:' + plan.id) : plan.opportunityId}:${key}`,
            ),
          ]),
        ),
      };
    }),
  );
}
export async function readProgress(binding: D1Database, studentId: string) {
  const db = drizzle(binding);
  const [rows, active] = await db.batch([
    db
      .select({ key: awards.key, points: awards.points })
      .from(awards)
      .where(eq(awards.studentId, studentId)),
    db
      .select({ checks: plans.checks, state: plans.state })
      .from(plans)
      .where(and(eq(plans.studentId, studentId), eq(plans.archived, false))),
  ]);
  return {
    ...levelInfo(rows.reduce((sum, award) => sum + award.points, 0)),
    compared: rows.some((award) => award.key === 'comparison'),
    requirementsReviewed: active.some((plan) => plan.checks.eligibility),
    preparationReady: active.some((plan) => preparationProgress(plan.checks, 'saved').ready),
    submissionRecorded: active.some((plan) => plan.state === 'submitted'),
  };
}
export async function saveCatalogPlans(
  binding: D1Database,
  studentId: string,
  opportunityIds: string[],
  comparison: boolean,
  lookup: CatalogLookup,
) {
  const db = drizzle(binding);
  if (
    !opportunityIds.length ||
    new Set(opportunityIds).size !== opportunityIds.length ||
    opportunityIds.some((id) => id.startsWith('manual-'))
  )
    return null;
  const published = await Promise.all(opportunityIds.map((id) => lookup(id)));
  const catalog = published.flatMap((card, i) =>
    card && card.id === opportunityIds[i]
      ? [{ id: card.id, source: snapshot(card), logoPath: card.logoPath }]
      : [],
  );
  if (catalog.length !== opportunityIds.length) return null;
  const ownerTargets = and(
    eq(plans.studentId, studentId),
    inArray(plans.opportunityId, opportunityIds),
  );
  // Mirror savedTarget: only the original published cards used "university" for admissions.
  const legacyKinds = JSON.stringify(Object.fromEntries(publishedUniversityKinds));
  const kind = sql`CASE
    WHEN json_type(last_source, '$.kind') IS NOT NULL THEN json_extract(last_source, '$.kind')
    WHEN json_type(last_source, '$.countryID') IS NOT NULL AND json_type(last_source, '$.en') IS NULL
      AND json_extract(last_source, '$.type') = 'university'
      THEN json_extract(${legacyKinds}, '$.' || opportunity_id)
    ELSE json_extract(last_source, '$.type') END`;
  const expectedKinds = JSON.stringify(
    Object.fromEntries(catalog.map(({ source }) => [source.id, source.kind])),
  );
  const matches = sql`json_extract(last_source, '$.id') = opportunity_id
    AND ${kind} = json_extract(${expectedKinds}, '$.' || opportunity_id)`;
  // Check the whole comparison at write time, before inserting or restoring any target.
  const valid = notExists(
    db
      .select()
      .from(plans)
      .where(and(ownerTargets, sql`(${matches}) IS NOT TRUE`)),
  );
  const now = new Date().toISOString();
  const choices = catalog.map((card) => ({ ...card, planId: crypto.randomUUID() }));
  const save = db
    .insert(plans)
    .select(
      db
        .select({
          id: sql`json_extract(value, '$.planId')`.as('id'),
          studentId: sql`${studentId}`.as('studentId'),
          opportunityId: sql`json_extract(value, '$.id')`.as('opportunityId'),
          lastSource: sql`json_extract(value, '$.source')`.as('lastSource'),
          privateVersion: sql`0`.as('privateVersion'),
          logoPath: sql`json_extract(value, '$.logoPath')`.as('logoPath'),
          state: sql`'saved'`.as('state'),
          archived: sql`0`.as('archived'),
          createdAt: sql`${now}`.as('createdAt'),
          checks: sql`${JSON.stringify(emptyChecks)}`.as('checks'),
          notes: sql`''`.as('notes'),
          notesVersion: sql`0`.as('notesVersion'),
          targetDate: sql`''`.as('targetDate'),
          submittedAt: sql`''`.as('submittedAt'),
        })
        .from(sql`json_each(${JSON.stringify(choices)})`)
        .where(valid),
    )
    .onConflictDoUpdate({
      target: [plans.studentId, plans.opportunityId],
      set: { archived: false },
      setWhere: eq(plans.archived, true),
    });
  const active = and(ownerTargets, matches, eq(plans.archived, false));
  const [, earned, rows, keys] = await db.batch([
    save,
    db
      .insert(awards)
      .select(
        db
          .select({
            studentId: plans.studentId,
            key: sql`'comparison'`.as('key'),
            points: sql`20`.as('points'),
            createdAt: sql`${now}`.as('created_at'),
          })
          .from(plans)
          .where(active)
          .groupBy(plans.studentId)
          .having(sql`${Number(comparison)} AND count(*) = ${catalog.length}`),
      )
      .onConflictDoNothing({ target: [awards.studentId, awards.key] })
      .returning({ points: awards.points }),
    db.select().from(plans).where(active),
    db.select({ key: awards.key }).from(awards).where(eq(awards.studentId, studentId)),
  ]);
  if (rows.length !== catalog.length) return null;
  const gained = earned[0]?.points ?? 0;
  const saved = await presentPlans(rows, keys, async (id) =>
    published.find((card) => card?.id === id),
  );
  const selected = catalog.flatMap(({ source }) =>
    saved.filter(
      (plan) =>
        !plan.archived &&
        !plan.unavailable &&
        plan.opportunityId === source.id &&
        plan.kind === source.kind,
    ),
  );
  return selected.length === opportunityIds.length ? { plans: selected, gained } : null;
}

export async function changeCatalogTarget(
  binding: D1Database,
  studentId: string,
  input: TargetChange,
  lookup: CatalogLookup,
) {
  const { planId, opportunityId, roundId } = input;
  const [plan] = await drizzle(binding)
    .select()
    .from(plans)
    .where(and(eq(plans.studentId, studentId), eq(plans.id, planId)));
  if (!plan || plan.opportunityId.startsWith('manual-')) return false;
  if (plan.lastSource.id !== plan.opportunityId) return false;
  const current = await lookup(plan.opportunityId);
  const saved = savedTarget(plan.lastSource);
  if (!saved.kind || current?.catalogSummary?.kind !== saved.kind) return false;
  const same = opportunityId === plan.opportunityId;
  const next = same ? current : await lookup(opportunityId);
  if (
    !next ||
    (!same &&
      (saved.kind !== 'university' ||
        next.catalogSummary?.kind !== 'admission' ||
        !current.catalog?.admissions?.some((admission) => admission.id === opportunityId)))
  )
    return false;
  const round = next.catalog?.rounds?.find((round) => round.id === roundId);
  if (roundId !== undefined && !round) return false;
  // Compare the saved target in the write; a competing refinement or duplicate must not replace either Plan.
  const result = await binding
    .prepare(`UPDATE OR IGNORE plans SET opportunity_id=?, last_source=?, logo_path=?
    WHERE student_id=? AND id=? AND opportunity_id=? AND last_source=? AND archived=0`)
    .bind(
      opportunityId,
      JSON.stringify({ ...snapshot(next, round), legacyAwardId: saved.legacyAwardId }),
      next.logoPath,
      studentId,
      planId,
      plan.opportunityId,
      JSON.stringify(plan.lastSource),
    )
    .run();
  return result.meta.changes === 1;
}

export async function recordCheck(
  binding: D1Database,
  studentId: string,
  planId: string,
  key: CheckKey,
  checked: boolean,
) {
  const db = drizzle(binding);
  const owner = and(eq(plans.studentId, studentId), eq(plans.id, planId));
  const checks = sql`json_set(${plans.checks}, ${'$.' + key}, json(${JSON.stringify(checked)}))`;
  const update = db
    .update(plans)
    .set({
      checks,
      state: sql`CASE WHEN ${plans.state} = 'submitted' THEN 'submitted' WHEN EXISTS (SELECT 1 FROM json_each(${checks}) WHERE value = 1) THEN 'preparing' ELSE 'saved' END`,
    })
    .where(owner)
    .returning({ id: plans.id });
  if (!checked) return { found: (await update).length > 0, gained: 0 };
  const points = key === 'eligibility' ? 25 : 10;
  const [updated, earned] = await db.batch([
    update,
    db
      .insert(awards)
      .select(
        db
          .select({
            studentId: plans.studentId,
            key: sql<string>`'check:' || ${awardSubject} || ':' || ${key}`.as('key'),
            points: sql<number>`${points}`.as('points'),
            createdAt: sql<string>`${new Date().toISOString()}`.as('created_at'),
          })
          .from(plans)
          .where(and(owner, sql`json_extract(${plans.checks}, ${'$.' + key}) = 1`)),
      )
      .onConflictDoNothing({ target: [awards.studentId, awards.key] })
      .returning({ points: awards.points }),
  ]);
  return { found: updated.length > 0, gained: earned[0]?.points ?? 0 };
}
export async function writeNotes(
  binding: D1Database,
  studentId: string,
  planId: string,
  notes: string,
  version: number,
) {
  const db = drizzle(binding);
  const owner = and(eq(plans.studentId, studentId), eq(plans.id, planId));
  const [written] = await db
    .update(plans)
    .set({ notes, notesVersion: sql`${plans.notesVersion} + 1` })
    .where(and(owner, eq(plans.notesVersion, version)))
    .returning({ notes: plans.notes, version: plans.notesVersion });
  if (written) return { status: 'saved' as const, ...written };
  const [current] = await db
    .select({ notes: plans.notes, version: plans.notesVersion })
    .from(plans)
    .where(owner);
  return current ? { status: 'conflict' as const, ...current } : null;
}
