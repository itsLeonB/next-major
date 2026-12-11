import { queryOptions } from '@tanstack/react-query';
import { getGoals } from './goals.functions';
import { getCatalog } from '../catalog/catalog.functions';
import { catalogSearch, type Language } from '../catalog/source';
export const homeCatalogQuery = (language: Language) => queryOptions({
  queryKey: ['catalog', 'home', language],
  queryFn: ({ signal }) => getCatalog({ data: { language, filters: catalogSearch.parse({}) }, signal }),
  retry: false, refetchOnReconnect: false,
});
export const goalsQuery = (sessionId: string) => queryOptions({
  queryKey: ['private', sessionId, 'goals'],
  queryFn: ({ signal }) => getGoals({ data: { initiatingSessionId: sessionId }, signal }),
  retry: false, refetchOnReconnect: false,
});
