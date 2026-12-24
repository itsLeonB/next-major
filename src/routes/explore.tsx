import { createFileRoute } from '@tanstack/react-router';
import { catalogQuery } from '../features/catalog/catalog.queries';
import { catalogSearch } from '../features/catalog/source';
import { CatalogPage, CatalogLoading, CatalogError } from '../features/catalog/catalog-page';
export const Route = createFileRoute('/explore')({
  validateSearch: catalogSearch,
  loaderDeps: ({ search: { q, country, degree, type, sort, page } }) => ({ filters: { q, country, degree, type, sort, page } }),
  loader: async ({ context, deps }) => {
    if (!import.meta.env.SSR || deps.filters.q) return;
    // Keep fast legacy results in browse HTML, but never stream a stalled D1 promise into hydration.
    const query = catalogQuery(deps.filters);
    await Promise.race([
      context.queryClient.prefetchQuery(query),
      new Promise<void>(resolve => setTimeout(resolve, 150)),
    ]);
    if (context.queryClient.isFetching(query)) context.queryClient.removeQueries(query);
  },
  head: () => ({ meta: [{ title: 'Explore · NextMajor' }] }),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogPage,
});
