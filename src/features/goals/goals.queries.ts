import { queryOptions } from '@tanstack/react-query';
import { getGoals } from './goals.functions';
export const goalsQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['private', sessionId, 'goals'],
    queryFn: ({ signal }) => getGoals({ data: { initiatingSessionId: sessionId }, signal }),
    retry: false,
    refetchOnReconnect: false,
  });
