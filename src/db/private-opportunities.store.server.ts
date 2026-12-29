import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, sql } from 'drizzle-orm';
import { plans } from './schema';
import { selectPlans } from './plans.store.server';
import {
  privateSource,
  PRIVATE_LIMIT,
  createPrivateInput,
  editPrivateInput,
} from '../features/private-opportunities/private-opportunity';
import type { z } from 'zod';

type Create = Omit<z.infer<typeof createPrivateInput>, 'initiatingSessionId'>;
type Edit = Omit<z.infer<typeof editPrivateInput>, 'initiatingSessionId'>;
// A private source lives on its one owner Plan; imports never write this table.
// studentId must come from requireSession, never from RPC input.
export async function createPrivate(binding: D1Database, studentId: string, input: Create) {
  const source = privateSource(input.opportunityId, input.details);
  await binding
    .prepare(`INSERT INTO plans (id,student_id,opportunity_id,last_source,logo_path,created_at,notes,target_date)
    SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM plans WHERE student_id=? AND opportunity_id LIKE 'manual-%') < ?
    ON CONFLICT(student_id,opportunity_id) DO NOTHING`)
    .bind(
      crypto.randomUUID(),
      studentId,
      input.opportunityId,
      JSON.stringify(source),
      '',
      new Date().toISOString(),
      input.notes,
      input.targetDate,
      studentId,
      PRIVATE_LIMIT,
    )
    .run();
  const saved = await selectPlans(binding, studentId);
  const plan = saved.find((plan) => plan.opportunityId === input.opportunityId);
  if (!plan) return null;
  const { id: _id, custom: _custom, ...details } = source;
  const identical =
    Object.entries(details).every(
      ([key, value]) =>
        JSON.stringify(plan.source[key as keyof typeof plan.source]) === JSON.stringify(value),
    ) &&
    plan.notes === input.notes &&
    plan.targetDate === input.targetDate;
  return { status: identical ? ('saved' as const) : ('conflict' as const), plan };
}
export async function editPrivate(binding: D1Database, studentId: string, input: Edit) {
  const db = drizzle(binding);
  const owner = and(
    eq(plans.studentId, studentId),
    eq(plans.id, input.planId),
    eq(plans.opportunityId, input.opportunityId),
    sql`json_extract(${plans.lastSource}, '$.custom') = 1`,
  );
  const [updated] = await db
    .update(plans)
    .set({
      lastSource: privateSource(input.opportunityId, input.details),
      privateVersion: sql`${plans.privateVersion} + 1`,
      notes: input.notes,
      notesVersion: sql`${plans.notesVersion} + 1`,
      targetDate: input.targetDate,
    })
    .where(
      and(
        owner,
        eq(plans.privateVersion, input.version),
        eq(plans.notesVersion, input.notesVersion),
        eq(plans.targetDate, input.expectedTargetDate),
      ),
    )
    .returning({ id: plans.id });
  const [current] = await selectPlans(binding, studentId, input.planId);
  if (!current || current.opportunityId !== input.opportunityId || !current.isPrivate) return null;
  return { status: updated ? ('saved' as const) : ('conflict' as const), plan: current };
}
