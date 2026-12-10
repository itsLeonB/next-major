import { queryOptions } from '@tanstack/react-query';
import { getCatalog, getOpportunity, getComparison } from './catalog.functions';
import type { Language, CatalogSearch } from './source';

export const catalogQuery = (language: Language, filters: CatalogSearch) => queryOptions({
  queryKey: ['catalog', language, filters],
  queryFn: () => getCatalog({ data: { language, filters } }), retry: false, staleTime: 0,
});
export const opportunityQuery = (language: Language, id: string) => queryOptions({
  queryKey: ['catalog', 'detail', language, id],
  queryFn: () => getOpportunity({ data: { language, id } }), retry: false, staleTime: 0,
});
export const comparisonQuery = (language: Language, ids: string[]) => queryOptions({
  queryKey: ['catalog', 'comparison', language, ids],
  queryFn: () => getComparison({ data: { language, ids } }), retry: false, staleTime: 0,
});
