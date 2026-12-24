import { createFileRoute } from '@tanstack/react-router';
import { HomePage, HomeLoading, HomeError } from '../features/goals/home-page';
import { homeCatalogQuery } from '../features/goals/goals.queries';
export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(homeCatalogQuery()),
  head: () => ({ meta: [{ title: 'My journey · NextMajor' }] }),
  component: HomePage, pendingComponent: HomeLoading, errorComponent: HomeError,
});
