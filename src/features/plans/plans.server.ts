import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { setResponseStatus } from '@tanstack/react-start/server';
import { requireSession } from '../auth/session.server';
import type { TargetChange } from './catalog-target';
import {
  changeCatalogTarget,
  selectPlans,
  saveCatalogPlans,
  recordCheck,
  writeNotes,
  readProgress,
} from '../../db/plans.store.server';
import { readStaticOpportunity } from '../catalog/static-catalog.server';
import type { CatalogTarget, CheckKey } from './preparation';

function missing(): never {
  setResponseStatus(404);
  throw new Error('Plan or opportunity unavailable');
}
export async function listPlans(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return selectPlans(env.DB, session.userId, undefined, readStaticOpportunity);
}
export async function readPlan(initiatingSessionId: string, planId: string) {
  const session = await requireSession(initiatingSessionId);
  const [plan] = await selectPlans(env.DB, session.userId, planId, readStaticOpportunity);
  return plan ?? missing();
}
export async function saveTargets(initiatingSessionId: string, targets: CatalogTarget[]) {
  const session = await requireSession(initiatingSessionId);
  const ids = targets.map((target) => target.opportunityId);
  return (
    (await saveCatalogPlans(env.DB, session.userId, ids, ids.length > 1, async (id) => {
      const card = await readStaticOpportunity(id);
      return targets.some(
        (target) => target.opportunityId === id && target.kind === card?.catalogSummary?.kind,
      )
        ? card
        : undefined;
    })) ?? missing()
  );
}
export async function updateTarget(initiatingSessionId: string, input: TargetChange) {
  const session = await requireSession(initiatingSessionId);
  if (!(await changeCatalogTarget(env.DB, session.userId, input, readStaticOpportunity))) missing();
}
export async function updateCheck(
  initiatingSessionId: string,
  planId: string,
  key: CheckKey,
  checked: boolean,
) {
  const session = await requireSession(initiatingSessionId);
  const result = await recordCheck(env.DB, session.userId, planId, key, checked);
  if (!result.found) missing();
  return { gained: result.gained };
}
export async function updateNotes(
  initiatingSessionId: string,
  planId: string,
  notes: string,
  version: number,
) {
  const session = await requireSession(initiatingSessionId);
  return (await writeNotes(env.DB, session.userId, planId, notes, version)) ?? missing();
}
export async function studentProgress(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return readProgress(env.DB, session.userId);
}
