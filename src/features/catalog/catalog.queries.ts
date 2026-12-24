import { queryOptions } from '@tanstack/react-query';
import { getCatalog, getOpportunity, getComparison } from './catalog.functions';
import type { CatalogSearch } from './source';
import { getPreferredCatalog } from '../goals/goals.functions';
import { fetchStaticOpportunity, staticDetailPath } from './static-catalog';

export const catalogQuery = (filters: CatalogSearch, sessionId?: string | null) => queryOptions({
  queryKey: sessionId && filters.sort === 'recommended' ? ['private', sessionId, 'catalog', filters] : ['catalog', filters],
  queryFn: ({ signal }) => sessionId && filters.sort === 'recommended' ? getPreferredCatalog({ data: { initiatingSessionId: sessionId, filters }, signal }) : getCatalog({ data: { filters }, signal }), retry: false, staleTime: 0, refetchOnReconnect: false,
});
export const opportunityQuery = (id: string) => queryOptions({
  queryKey: ['catalog', 'detail', id],
  queryFn: ({ signal }) => typeof document !== 'undefined' && staticDetailPath(id) ? fetchStaticOpportunity(id, signal) : getOpportunity({ data: { id }, signal }), retry: false, staleTime: 0,
});
export const comparisonQuery = (ids: string[]) => queryOptions({
  queryKey: ['catalog', 'comparison', ids],
  queryFn: () => getComparison({ data: { ids } }), retry: false, staleTime: 0,
});
