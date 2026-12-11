import { createFileRoute } from '@tanstack/react-router';
import { calendarQuery } from '../features/calendar/calendar.queries';
import { calendarSearch } from '../features/calendar/calendar-source';
import { CalendarPage, CalendarLoading, CalendarError } from '../features/calendar/calendar-page';

export const Route = createFileRoute('/calendar')({
  validateSearch: calendarSearch,
  loaderDeps: ({ search: { lang } }) => ({ language: lang }),
  loader: ({ context, deps }) => context.queryClient.fetchQuery(calendarQuery(deps.language)),
  head: ({ match }) => ({ meta: [{ title: `${match.search.lang === 'en' ? 'Calendar' : 'Kalender'} · NextMajor` }] }),
  pendingComponent: CalendarLoading,
  errorComponent: CalendarError,
  component: CalendarPage,
});
