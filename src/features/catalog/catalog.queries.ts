import { queryOptions } from '@tanstack/react-query';
import { getOpportunity } from './catalog.functions';
import type { Language } from './source';

export const opportunityQuery = (language: Language) => queryOptions({
  queryKey: ['catalog', 'mext', language],
  queryFn: () => getOpportunity({ data: { language } }),
  retry: false,
  staleTime: 0,
});
