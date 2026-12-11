import { createFileRoute } from '@tanstack/react-router';
import { ProfilePage } from '../features/goals/goals-pages';
export const Route = createFileRoute('/profile')({
  head: ({ match }) => ({ meta: [{ title: `${match.search.lang === 'en' ? 'My account' : 'Akun saya'} · NextMajor` }] }),
  component: ProfilePage,
});
