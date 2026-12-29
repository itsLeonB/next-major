import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';
import { setResponseStatus } from '@tanstack/react-start/server';
import { requireSession } from '../auth/session.server';
import {
  selectTasks,
  createTaskRecord,
  editTaskRecord,
  completeTaskRecord,
  deleteTaskRecord,
} from '../../db/tasks.store.server';
import type { TaskFields } from './tasks';

function available<T extends { status: string }>(result: T) {
  if (result.status === 'unavailable') {
    setResponseStatus(404);
    throw new Error('Task or linked Plan unavailable');
  }
  return result;
}
export async function listTasks(initiatingSessionId: string) {
  const session = await requireSession(initiatingSessionId);
  return selectTasks(env.DB, session.userId);
}
export async function createTask(initiatingSessionId: string, taskId: string, fields: TaskFields) {
  const session = await requireSession(initiatingSessionId);
  return available(await createTaskRecord(env.DB, session.userId, taskId, fields));
}
export async function editTask(
  initiatingSessionId: string,
  taskId: string,
  fields: TaskFields,
  version: number,
) {
  const session = await requireSession(initiatingSessionId);
  return available(await editTaskRecord(env.DB, session.userId, taskId, fields, version));
}
export async function completeTask(
  initiatingSessionId: string,
  taskId: string,
  completed: boolean,
) {
  const session = await requireSession(initiatingSessionId);
  return available(await completeTaskRecord(env.DB, session.userId, taskId, completed));
}
export async function removeTask(initiatingSessionId: string, taskId: string, version: number) {
  const session = await requireSession(initiatingSessionId);
  return available(await deleteTaskRecord(env.DB, session.userId, taskId, version));
}
