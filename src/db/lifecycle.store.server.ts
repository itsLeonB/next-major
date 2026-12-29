import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, sql } from 'drizzle-orm';
import { plans, awards, awardSubject } from './schema';
import { canSubmit, lifecycleChange, type LifecycleChange } from '../features/plans/lifecycle';

// studentId comes only from requireSession in production; never from RPC input.
export async function changePlanLifecycle(
  binding: D1Database,
  studentId: string,
  planId: string,
  change: LifecycleChange,
) {
  const input = lifecycleChange.parse(change);
  if (input.action === 'submit' && !canSubmit(input.submittedAt, input.timeZone))
    throw new Error('Choose a valid submission date, today or earlier');
  const db = drizzle(binding);
  const owner = and(eq(plans.studentId, studentId), eq(plans.id, planId));
  const update = db
    .update(plans)
    .set(
      input.action === 'target'
        ? { targetDate: input.targetDate }
        : input.action === 'submit'
          ? { state: 'submitted', submittedAt: input.submittedAt }
          : input.action === 'undo'
            ? {
                state: sql`CASE WHEN EXISTS (SELECT 1 FROM json_each(${plans.checks}) WHERE value = 1) THEN 'preparing' ELSE 'saved' END`,
                submittedAt: '',
              }
            : { archived: input.archived },
    )
    .where(owner)
    .returning({ id: plans.id });
  const points =
    input.action === 'submit' ? 50 : input.action === 'target' && input.targetDate ? 15 : 0;
  if (!points) return { found: (await update).length > 0, gained: 0 };
  const prefix = input.action === 'submit' ? 'submit:' : 'target:';
  const [updated, earned] = await db.batch([
    update,
    db
      .insert(awards)
      .select(
        db
          .select({
            studentId: plans.studentId,
            key: sql<string>`${prefix} || ${awardSubject}`.as('key'),
            points: sql<number>`${points}`.as('points'),
            createdAt: sql<string>`${new Date().toISOString()}`.as('created_at'),
          })
          .from(plans)
          .where(owner),
      )
      .onConflictDoNothing({ target: [awards.studentId, awards.key] })
      .returning({ points: awards.points }),
  ]);
  return { found: updated.length > 0, gained: earned[0]?.points ?? 0 };
}
