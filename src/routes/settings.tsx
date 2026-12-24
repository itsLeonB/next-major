import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '../features/goals/goals-pages';
export const Route = createFileRoute('/settings')({
  head: () => ({ meta: [{ title: `Settings · NextMajor` }] }),
  component: SettingsPage,
});
