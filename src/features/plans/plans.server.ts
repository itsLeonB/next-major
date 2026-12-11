import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { setResponseStatus } from '@tanstack/react-start/server';
import { requireSession } from '../auth/session.server';
import { selectPlans, saveCatalogPlans, recordCheck, writeNotes, readProgress } from '../../db/plans.store.server';
import type { CheckKey } from './preparation';

function missing(): never { setResponseStatus(404); throw new Error('Plan or opportunity unavailable'); }
export async function listPlans(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return selectPlans(env.DB, session.userId);
}
export async function readPlan(initiatingSessionId: string, planId: string) {
  const session = await requireSession(initiatingSessionId);
  const [plan] = await selectPlans(env.DB, session.userId, planId);
  return plan ?? missing();
}
export async function savePlan(initiatingSessionId: string, opportunityId: string) {
  const session = await requireSession(initiatingSessionId);
  const saved = await saveCatalogPlans(env.DB, session.userId, [opportunityId]);
  return saved?.plans[0] ?? missing();
}
export async function saveComparison(initiatingSessionId: string, opportunityIds: string[]) {
  const session = await requireSession(initiatingSessionId);
  return await saveCatalogPlans(env.DB, session.userId, opportunityIds, true) ?? missing();
}
export async function updateCheck(initiatingSessionId: string, planId: string, key: CheckKey, checked: boolean) {
  const session = await requireSession(initiatingSessionId);
  const result = await recordCheck(env.DB, session.userId, planId, key, checked);
  if (!result.found) missing();
  return { gained: result.gained };
}
export async function updateNotes(initiatingSessionId: string, planId: string, notes: string, version: number) {
  const session = await requireSession(initiatingSessionId);
  return await writeNotes(env.DB, session.userId, planId, notes, version) ?? missing();
}
export async function studentProgress(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return readProgress(env.DB, session.userId);
}
