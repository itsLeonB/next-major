import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, desc } from 'drizzle-orm';
import { setResponseStatus } from '@tanstack/react-start/server';
import { opportunities, plans } from '../../db/schema';
import { opportunitySource } from '../catalog/source';
import { requireSession } from '../auth/session.server';

function missing(): never { setResponseStatus(404); throw new Error('Plan or opportunity unavailable'); }
async function selectPlans(studentId: string, planId?: string) {
  const rows = await drizzle(env.DB).select({ plan: plans, current: opportunities.source, currentLogo: opportunities.logoPath })
    .from(plans).leftJoin(opportunities, eq(plans.opportunityId, opportunities.id))
    .where(and(eq(plans.studentId, studentId), planId ? eq(plans.id, planId) : undefined))
    .orderBy(desc(plans.createdAt));
  return rows.map(({ plan, current, currentLogo }) => {
    const source = opportunitySource.parse(current ?? plan.lastSource);
    return {
      id: plan.id, opportunityId: plan.opportunityId, state: plan.state, archived: plan.archived,
      source: { name: source.name, provider: source.provider, summary: source.summary, en: { provider: source.en.provider, summary: source.en.summary } },
      logoPath: currentLogo ?? plan.logoPath,
    };
  });
}
export async function listPlans(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return selectPlans(session.userId);
}
export async function readPlan(initiatingSessionId: string, planId: string) {
  const session = await requireSession(initiatingSessionId);
  const [plan] = await selectPlans(session.userId, planId);
  return plan ?? missing();
}
export async function savePlan(initiatingSessionId: string, opportunityId: string) {
  const session = await requireSession(initiatingSessionId);
  const db = drizzle(env.DB);
  // Reopening an archived/submitted Plan must not reset or duplicate it.
  const [existing] = await db.select({ id: plans.id }).from(plans)
    .where(and(eq(plans.studentId, session.userId), eq(plans.opportunityId, opportunityId))).limit(1);
  if (existing) return readPlan(initiatingSessionId, existing.id);
  const [opportunity] = await db.select().from(opportunities).where(eq(opportunities.id, opportunityId)).limit(1);
  if (!opportunity) missing();
  await db.insert(plans).values({
    id: crypto.randomUUID(), studentId: session.userId, opportunityId,
    lastSource: opportunitySource.parse(opportunity.source), logoPath: opportunity.logoPath, createdAt: new Date().toISOString(),
  }).onConflictDoNothing({ target: [plans.studentId, plans.opportunityId] });
  const [saved] = await db.select({ id: plans.id }).from(plans)
    .where(and(eq(plans.studentId, session.userId), eq(plans.opportunityId, opportunityId))).limit(1);
  if (!saved) missing();
  return readPlan(initiatingSessionId, saved.id);
}
