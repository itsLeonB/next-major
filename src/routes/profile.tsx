import { createFileRoute } from '@tanstack/react-router';
import { ProfilePage } from '../features/goals/goals-pages';
export const Route = createFileRoute('/profile')({
  head: () => ({ meta: [{ title: 'My account · NextMajor' }] }),
  component: ProfilePage,
});
