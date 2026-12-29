import { z } from 'zod';
import { isNonTextControl } from '../../lib/text';
import { calendarDate } from '../calendar/calendar-source';
import { sessionInput } from '../plans/preparation';

const plainText = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => !Array.from(value).some(isNonTextControl))
    .transform((value) => value.trim());
export const taskFields = z
  .object({
    title: plainText(180)
      .transform((value) => value.replace(/[\r\n\t]+/g, ' '))
      .pipe(z.string().min(1)),
    notes: plainText(2000),
    dueDate: z.string().refine((value) => value === '' || calendarDate.safeParse(value).success),
    planId: z.uuid().nullable(),
    completed: z.boolean(),
  })
  .strict();
export type TaskFields = z.output<typeof taskFields>;
export const taskIdentity = sessionInput.extend({ taskId: z.uuid() }).strict();
export const createTaskInput = taskIdentity.extend({ fields: taskFields }).strict();
export const editTaskInput = createTaskInput
  .extend({
    version: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER - 1),
  })
  .strict();
export const completeTaskInput = taskIdentity.extend({ completed: z.boolean() }).strict();
export const removeTaskInput = taskIdentity
  .extend({
    version: z
      .number()
      .int()
      .nonnegative()
      .max(Number.MAX_SAFE_INTEGER - 1),
  })
  .strict();
export type TaskFilter = 'open' | 'done' | 'all';
export function filterTasks<
  T extends { planId: string | null; completed: boolean; dueDate: string },
>(tasks: T[], filter: TaskFilter, planId?: string) {
  return tasks
    .filter((task) =>
      planId
        ? task.planId === planId
        : filter === 'all' || (filter === 'done' ? task.completed : !task.completed),
    )
    .sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        (a.dueDate || '9999').localeCompare(b.dueDate || '9999'),
    );
}
