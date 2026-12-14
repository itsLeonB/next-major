import { queryOptions } from '@tanstack/react-query';
import { getCatalog, getOpportunity, getComparison } from './catalog.functions';
import type { Language, CatalogSearch } from './source';
import { getPreferredCatalog } from '../goals/goals.functions';

export const catalogQuery = (language: Language, filters: CatalogSearch, sessionId?: string | null) => queryOptions({
  queryKey: sessionId && filters.sort === 'recommended' ? ['private', sessionId, 'catalog', language, filters] : ['catalog', language, filters],
  queryFn: ({ signal }) => sessionId && filters.sort === 'recommended' ? getPreferredCatalog({ data: { initiatingSessionId: sessionId, language, filters }, signal }) : getCatalog({ data: { language, filters }, signal }), retry: false, staleTime: 0, refetchOnReconnect: false,
});
export const opportunityQuery = (language: Language, id: string) => queryOptions({
  queryKey: ['catalog', 'detail', language, id],
  queryFn: () => getOpportunity({ data: { language, id } }), retry: false, staleTime: 0,
});
export const comparisonQuery = (language: Language, ids: string[]) => queryOptions({
  queryKey: ['catalog', 'comparison', language, ids],
  queryFn: () => getComparison({ data: { language, ids } }), retry: false, staleTime: 0,
});
