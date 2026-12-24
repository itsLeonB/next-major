import { createFileRoute } from '@tanstack/react-router';
import { catalogQuery } from '../features/catalog/catalog.queries';
import { catalogSearch } from '../features/catalog/source';
import { CatalogPage, CatalogLoading, CatalogError } from '../features/catalog/catalog-page';
export const Route = createFileRoute('/explore')({
  validateSearch: catalogSearch,
  loaderDeps: ({ search: { q, country, degree, type, sort, page } }) => ({ filters: { q, country, degree, type, sort, page } }),
  loader: ({ context, deps }) => context.queryClient.fetchQuery(catalogQuery(deps.filters)),
  head: () => ({ meta: [{ title: 'Explore · NextMajor' }] }),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogPage,
});
