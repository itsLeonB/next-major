import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { setResponseStatus } from '@tanstack/react-start/server';
import { requireSession } from '../auth/session.server';
import {
  selectEvents,
  createEventRecord,
  editEventRecord,
  deleteEventRecord,
} from '../../db/personal-events.store.server';
import type { EventFields } from './personal-events';
function available<T extends { status: string }>(result: T) {
  if (result.status === 'unavailable') {
    setResponseStatus(404);
    throw new Error('Event or linked Plan unavailable');
  }
  return result;
}
export async function listEvents(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return selectEvents(env.DB, session.userId);
}
export async function createEvent(
  initiatingSessionId: string,
  eventId: string,
  fields: EventFields,
) {
  const session = await requireSession(initiatingSessionId);
  return available(await createEventRecord(env.DB, session.userId, eventId, fields));
}
export async function editEvent(
  initiatingSessionId: string,
  eventId: string,
  fields: EventFields,
  version: number,
) {
  const session = await requireSession(initiatingSessionId);
  return available(await editEventRecord(env.DB, session.userId, eventId, fields, version));
}
export async function removeEvent(initiatingSessionId: string, eventId: string, version: number) {
  const session = await requireSession(initiatingSessionId);
  return available(await deleteEventRecord(env.DB, session.userId, eventId, version));
}
