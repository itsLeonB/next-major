import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { setResponseStatus } from '@tanstack/react-start/server';
import { requireSession } from '../auth/session.server';
import { createPrivate, editPrivate } from '../../db/private-opportunities.store.server';
import type { createPrivateInput, editPrivateInput } from './private-opportunity';
import type { z } from 'zod';
export async function createPrivateOpportunity(data: z.infer<typeof createPrivateInput>) {
  const session = await requireSession(data.initiatingSessionId);
  const plan = await createPrivate(env.DB, session.userId, data);
  if (!plan) {
    setResponseStatus(409);
    throw new Error('Opportunity limit reached (200)');
  }
  return plan;
}
export async function editPrivateOpportunity(data: z.infer<typeof editPrivateInput>) {
  const session = await requireSession(data.initiatingSessionId);
  const result = await editPrivate(env.DB, session.userId, data);
  if (!result) {
    setResponseStatus(404);
    throw new Error('Private opportunity unavailable');
  }
  return result;
}
