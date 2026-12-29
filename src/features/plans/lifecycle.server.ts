import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { setResponseStatus } from '@tanstack/react-start/server';
import { requireSession } from '../auth/session.server';
import { changePlanLifecycle } from '../../db/lifecycle.store.server';
import type { LifecycleChange } from './lifecycle';

export async function updatePlanLifecycle(
  initiatingSessionId: string,
  planId: string,
  change: LifecycleChange,
) {
  const session = await requireSession(initiatingSessionId);
  const result = await changePlanLifecycle(env.DB, session.userId, planId, change);
  if (!result.found) {
    setResponseStatus(404);
    throw new Error('Plan unavailable');
  }
  return { gained: result.gained };
}
