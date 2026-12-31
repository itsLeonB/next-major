import { queryOptions } from '@tanstack/react-query';
import { comparisonInput, detailInput } from './source';
import { catalogVersion, fetchStaticOpportunity, fetchStaticProgram } from './static-catalog';

export const opportunityQuery = (id: string) =>
  queryOptions({
    queryKey: ['catalog', 2, catalogVersion, 'detail', id],
    queryFn: ({ signal }) => fetchStaticOpportunity(detailInput.parse({ id }).id, signal),
    retry: false,
  });
export const programQuery = (id: string) =>
  queryOptions({
    queryKey: ['catalog', 2, catalogVersion, 'program', id],
    queryFn: ({ signal }) => fetchStaticProgram(detailInput.parse({ id }).id, signal),
    retry: false,
  });
export const comparisonQuery = (ids: string[]) =>
  queryOptions({
    queryKey: ['catalog', 2, catalogVersion, 'comparison', ids],
    queryFn: ({ signal }) =>
      Promise.all(
        comparisonInput.parse({ ids }).ids.map((id) => fetchStaticOpportunity(id, signal)),
      ),
    retry: false,
  });
