import type { Plan } from './plan-preparation';
import type { Task } from '../tasks/tasks.queries';
import { CHECKS } from './preparation';
import { CHECK_TEXT } from './preparation-copy';
import { displayPlanDate } from './lifecycle';

type SummaryPlan = Pick<
  Plan,
  'id' | 'state' | 'targetDate' | 'submittedAt' | 'checks' | 'notes' | 'country' | 'isPrivate'
> &
  Partial<Pick<Plan, 'kind' | 'round' | 'roundUnavailable' | 'unavailable'>> & {
    source: Pick<Plan['source'], 'name' | 'type' | 'url'>;
  };
export function planSummary(
  plan: SummaryPlan,
  tasks: Pick<Task, 'planId' | 'title' | 'dueDate' | 'completed'>[],
) {
  const date = (value: string) => displayPlanDate(value);
  const status =
    plan.state === 'submitted'
      ? 'Submission recorded on ' + date(plan.submittedAt)
      : 'In preparation';
  return [
    'NEXTMAJOR · STUDY PLAN',
    plan.source.name,
    `${plan.country['en']} | ${plan.kind === 'admission' ? 'Admission' : plan.source.type === 'university' ? 'University' : 'Scholarship'}`,
    ...(plan.unavailable ? ['No longer in the Catalog'] : []),
    ...(plan.round
      ? ['Round: ' + plan.round.name + (plan.roundUnavailable ? ' (unavailable)' : '')]
      : []),
    '',
    `Status: ${status}`,
    `Personal target: ${date(plan.targetDate)} (not an official deadline)`,
    `${plan.isPrivate ? 'Your source' : 'Official source'}: ${plan.source.url || 'Not added'}`,
    '',
    'PREPARATION',
    ...CHECKS.map((key) => `[${plan.checks[key] ? 'x' : ' '}] ${CHECK_TEXT[key][0]}`),
    '',
    'PERSONAL TASKS',
    ...tasks
      .filter((task) => task.planId === plan.id)
      .map(
        (task) =>
          `[${task.completed ? 'x' : ' '}] ${task.title}${task.dueDate ? ' · ' + date(task.dueDate) : ''}`,
      ),
    '',
    'NOTES',
    plan.notes || 'No notes yet.',
    '',
    'This summary is a personal plan. Submit applications through the official portal and check the latest requirements.',
    '',
  ].join('\n');
}
export const essayTemplate = `STUDY ESSAY OUTLINE

1. Your starting point
What experience shaped your interest in this field? Choose one concrete example.

2. The change you want to make
What problem or question do you want to understand? Why does it matter to you?

3. Why this program
Connect your goals to courses, methods, or research opportunities the program actually offers. Check its official website.

4. Evidence of your readiness
Describe what you did, the result, and what you learned. Use examples you can support.

5. Your next steps after studying
Explain the contribution you want to make and realistic first steps toward it.

BEFORE SUBMITTING
Follow the official questions and word limit. Write in your own voice. Check the program name, consistency, and spelling.`;
