import { createFileRoute } from '@tanstack/react-router';
import { HomePage, HomeLoading, HomeError } from '../features/goals/home-page';
import { homeCatalogQuery } from '../features/goals/goals.queries';
export const Route = createFileRoute('/')({
  loaderDeps: ({ search: { lang } }) => ({ lang }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(homeCatalogQuery(deps.lang)),
  head: ({ match }) => ({ meta: [{ title: `${match.search.lang === 'en' ? 'My journey' : 'Perjalananku'} · NextMajor` }] }),
  component: HomePage, pendingComponent: HomeLoading, errorComponent: HomeError,
});
