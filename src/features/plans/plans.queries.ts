import { queryOptions } from '@tanstack/react-query';
import { getPlans, getPlan, getProgress } from './plans.functions';
import type { CatalogTarget } from './preparation';

export function isOpenPlan(
  plan: Awaited<ReturnType<typeof getPlans>>[number],
  opportunityId: string,
  kind: CatalogTarget['kind'],
) {
  return (
    plan.opportunityId === opportunityId &&
    plan.kind === kind &&
    !plan.unavailable &&
    !plan.archived
  );
}

export const plansQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['private', sessionId, 'plans'],
    queryFn: ({ signal }) => getPlans({ data: { initiatingSessionId: sessionId }, signal }),
    retry: false,
    refetchOnReconnect: false,
  });
export const progressQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['private', sessionId, 'progress'],
    queryFn: ({ signal }) => getProgress({ data: { initiatingSessionId: sessionId }, signal }),
    retry: false,
    refetchOnReconnect: false,
  });
export const planQuery = (sessionId: string, planId: string) =>
  queryOptions({
    queryKey: ['private', sessionId, 'plans', planId],
    queryFn: ({ signal }) => getPlan({ data: { initiatingSessionId: sessionId, planId }, signal }),
    retry: false,
    refetchOnReconnect: false,
  });
