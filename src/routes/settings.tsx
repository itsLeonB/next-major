import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '../features/goals/goals-pages';
export const Route = createFileRoute('/settings')({
  head: ({ match }) => ({ meta: [{ title: `${match.search.lang === 'en' ? 'Settings' : 'Pengaturan'} · NextMajor` }] }),
  component: SettingsPage,
});
