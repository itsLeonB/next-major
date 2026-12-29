import '@tanstack/react-start/server-only';
import { drizzle } from 'drizzle-orm/d1';
import { and, eq, sql, asc } from 'drizzle-orm';
import { tasks, plans } from './schema';
import { taskFields, type TaskFields } from '../features/tasks/tasks';

// Only authenticated server handlers supply studentId. The composite FK also protects Plan links.
export async function selectTasks(binding: D1Database, studentId: string, taskId?: string) {
  return drizzle(binding)
    .select({
      id: tasks.id,
      title: tasks.title,
      notes: tasks.notes,
      dueDate: tasks.dueDate,
      completed: tasks.completed,
      planId: tasks.planId,
      version: tasks.version,
      planArchived: plans.archived,
    })
    .from(tasks)
    .leftJoin(plans, and(eq(tasks.planId, plans.id), eq(tasks.studentId, plans.studentId)))
    .where(
      and(eq(tasks.studentId, studentId), taskId === undefined ? undefined : eq(tasks.id, taskId)),
    )
    .orderBy(asc(tasks.createdAt), asc(tasks.id));
}
async function ownsLink(binding: D1Database, studentId: string, planId: string | null) {
  if (planId === null) return true;
  return (
    (
      await drizzle(binding)
        .select({ id: plans.id })
        .from(plans)
        .where(and(eq(plans.id, planId), eq(plans.studentId, studentId)))
    ).length > 0
  );
}
export async function createTaskRecord(
  binding: D1Database,
  studentId: string,
  taskId: string,
  input: TaskFields,
) {
  const fields = taskFields.parse(input);
  if (!(await ownsLink(binding, studentId, fields.planId)))
    return { status: 'unavailable' as const };
  const db = drizzle(binding);
  await db.run(sql`INSERT INTO tasks (id, student_id, plan_id, title, notes, due_date, completed, created_at)
    SELECT ${taskId}, ${studentId}, ${fields.planId}, ${fields.title}, ${fields.notes}, ${fields.dueDate}, ${Number(fields.completed)}, ${new Date().toISOString()}
    WHERE (SELECT count(*) FROM tasks WHERE student_id = ${studentId}) < 500
    ON CONFLICT(id) DO NOTHING`);
  const [task] = await selectTasks(binding, studentId, taskId);
  if (!task) return { status: 'unavailable' as const };
  if (
    task.title !== fields.title ||
    task.notes !== fields.notes ||
    task.dueDate !== fields.dueDate ||
    task.completed !== fields.completed ||
    task.planId !== fields.planId
  )
    return { status: 'conflict' as const };
  return { status: 'saved' as const, task };
}
export async function editTaskRecord(
  binding: D1Database,
  studentId: string,
  taskId: string,
  input: TaskFields,
  version: number,
) {
  const fields = taskFields.parse(input);
  if (!(await ownsLink(binding, studentId, fields.planId)))
    return { status: 'unavailable' as const };
  const db = drizzle(binding);
  const result = await db
    .update(tasks)
    .set({ ...fields, version: sql`${tasks.version} + 1` })
    .where(and(eq(tasks.studentId, studentId), eq(tasks.id, taskId), eq(tasks.version, version)))
    .returning({ id: tasks.id });
  const [task] = await selectTasks(binding, studentId, taskId);
  return !task
    ? { status: 'unavailable' as const }
    : !result.length
      ? { status: 'conflict' as const }
      : { status: 'saved' as const, task };
}
export async function completeTaskRecord(
  binding: D1Database,
  studentId: string,
  taskId: string,
  completed: boolean,
) {
  const result = await drizzle(binding)
    .update(tasks)
    .set({ completed, version: sql`${tasks.version} + 1` })
    .where(and(eq(tasks.studentId, studentId), eq(tasks.id, taskId)))
    .returning({ id: tasks.id });
  return { status: result.length ? ('saved' as const) : ('unavailable' as const) };
}
export async function deleteTaskRecord(
  binding: D1Database,
  studentId: string,
  taskId: string,
  version: number,
) {
  const db = drizzle(binding);
  const result = await db
    .delete(tasks)
    .where(and(eq(tasks.studentId, studentId), eq(tasks.id, taskId), eq(tasks.version, version)))
    .returning({ id: tasks.id });
  if (result.length) return { status: 'saved' as const };
  const current = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.studentId, studentId), eq(tasks.id, taskId)));
  return { status: current.length ? ('conflict' as const) : ('unavailable' as const) };
}
