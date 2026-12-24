import { queryOptions } from '@tanstack/react-query';
import { getGoals } from './goals.functions';
import { getCatalog } from '../catalog/catalog.functions';
import { catalogSearch } from '../catalog/source';
export const homeCatalogQuery = () => queryOptions({
  queryKey: ['catalog', 'home'],
  queryFn: ({ signal }) => getCatalog({ data: { filters: catalogSearch.parse({}) }, signal }),
  retry: false, refetchOnReconnect: false,
});
export const goalsQuery = (sessionId: string) => queryOptions({
  queryKey: ['private', sessionId, 'goals'],
  queryFn: ({ signal }) => getGoals({ data: { initiatingSessionId: sessionId }, signal }),
  retry: false, refetchOnReconnect: false,
});
