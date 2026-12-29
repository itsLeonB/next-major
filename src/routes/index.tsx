import { createFileRoute } from '@tanstack/react-router';
import { HomePage, HomeLoading, HomeError } from '../features/goals/home-page';
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: 'My journey · NextMajor' }] }),
  component: HomePage,
  pendingComponent: HomeLoading,
  errorComponent: HomeError,
});
