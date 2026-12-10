import { createFileRoute } from '@tanstack/react-router';
import { opportunityQuery } from '../features/catalog/catalog.queries';
import { CatalogPage, CatalogLoading, CatalogError } from '../features/catalog/catalog-page';
export const Route = createFileRoute('/explore')({
  loaderDeps: ({ search }) => ({ language: search.lang }),
  loader: ({ context, deps }) => context.queryClient.fetchQuery(opportunityQuery(deps.language)),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogPage,
});
