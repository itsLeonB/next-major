import { createFileRoute } from '@tanstack/react-router';
import { catalogQuery } from '../features/catalog/catalog.queries';
import { catalogSearch } from '../features/catalog/source';
import { CatalogPage, CatalogLoading, CatalogError } from '../features/catalog/catalog-page';
export const Route = createFileRoute('/explore')({
  validateSearch: catalogSearch,
  loaderDeps: ({ search: { lang, q, country, degree, type, sort, page } }) => ({ language: lang, filters: { q, country, degree, type, sort, page } }),
  loader: ({ context, deps }) => context.queryClient.fetchQuery(catalogQuery(deps.language, deps.filters)),
  head: ({ match }) => ({ meta: [{ title: `${match.search.lang === 'en' ? 'Explore' : 'Jelajahi'} · NextMajor` }] }),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogPage,
});
