import { createFileRoute } from '@tanstack/react-router';
import { catalogSearch } from '../features/catalog/source';
import { CatalogPage, CatalogLoading, CatalogError } from '../features/catalog/catalog-page';
export const Route = createFileRoute('/explore')({
  validateSearch: catalogSearch,
  head: () => ({ meta: [{ title: 'Explore · NextMajor' }] }),
  pendingComponent: CatalogLoading,
  errorComponent: CatalogError,
  component: CatalogPage,
});
