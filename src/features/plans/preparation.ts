import { z } from 'zod';

export const CHECKS = ['eligibility', 'cv', 'academic', 'statement', 'reference'] as const;
export type CheckKey = typeof CHECKS[number];
export type Checks = Record<CheckKey, boolean>;
export type PlanState = 'saved' | 'preparing' | 'submitted';
export const emptyChecks: Checks = { eligibility: false, cv: false, academic: false, statement: false, reference: false };
export const sessionInput = z.object({ initiatingSessionId: z.string().min(1).max(200) }).strict();
export const planInput = sessionInput.extend({ planId: z.uuid() }).strict();
export const checkInput = planInput.extend({ key: z.enum(CHECKS), checked: z.boolean() }).strict();
export const noteInput = planInput.extend({ notes: z.string().max(5000), version: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1) }).strict();
export const comparisonInput = sessionInput.extend({ opportunityIds: z.array(z.string().min(1).max(200)).min(2).max(3).refine(ids => new Set(ids).size === ids.length) }).strict();

export function preparationProgress(checks: Checks, state: PlanState) {
  const completed = CHECKS.filter(key => checks[key]).length;
  return { completed, ready: completed === CHECKS.length, next: CHECKS.find(key => !checks[key]) ?? null, state: state === 'submitted' ? state : completed ? 'preparing' as const : 'saved' as const };
}

export const LEVELS = [
  { id: 'Penjelajah', en: 'Explorer', xp: 0 },
  { id: 'Punya arah', en: 'Finding direction', xp: 30 },
  { id: 'Pencari peluang', en: 'Opportunity seeker', xp: 80 },
  { id: 'Perencana', en: 'Planner', xp: 125 },
  { id: 'Pembuka jalan', en: 'Pathfinder', xp: 160 },
] as const;
export function levelInfo(xp: number) {
  let level = 0;
  LEVELS.forEach((item, index) => { if (xp >= item.xp) level = index; });
  const current = LEVELS[level];
  const next = LEVELS[level + 1] ?? null;
  return { xp, level, current, next, percent: next ? Math.round((xp - current.xp) / (next.xp - current.xp) * 100) : 100 };
}
