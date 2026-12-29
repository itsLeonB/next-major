import { queryOptions } from '@tanstack/react-query';
import { getTasks } from './tasks.functions';

// Includes undated/completed tasks and linked Plan archive state for Calendar consumers.
export const tasksQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['private', sessionId, 'tasks'],
    queryFn: ({ signal }) => getTasks({ data: { initiatingSessionId: sessionId }, signal }),
    retry: false,
    refetchOnReconnect: false,
  });
export type Task = Awaited<ReturnType<typeof getTasks>>[number];
