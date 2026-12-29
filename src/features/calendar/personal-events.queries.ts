import { queryOptions } from '@tanstack/react-query';
import { getPersonalEvents } from './personal-events.functions';
export const personalEventsQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['private', sessionId, 'events'],
    queryFn: ({ signal }) =>
      getPersonalEvents({ data: { initiatingSessionId: sessionId }, signal }),
    retry: false,
    refetchOnReconnect: false,
  });
export type PersonalEvent = Awaited<ReturnType<typeof getPersonalEvents>>[number];
