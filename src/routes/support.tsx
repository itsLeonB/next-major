import { createFileRoute } from '@tanstack/react-router';
import { SupportPage } from '../features/support/support-page';

export const Route = createFileRoute('/support')({
  head: () => ({ meta: [{ title: 'Traktir · NextMajor' }] }),
  component: SupportPage,
});
