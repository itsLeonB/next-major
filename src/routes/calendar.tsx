import { createFileRoute } from '@tanstack/react-router';
import { calendarQuery } from '../features/calendar/calendar.queries';
import { calendarSearch } from '../features/calendar/calendar-source';
import { CalendarPage, CalendarLoading, CalendarError } from '../features/calendar/calendar-page';

export const Route = createFileRoute('/calendar')({
  validateSearch: calendarSearch,
  loader: ({ context }) => context.queryClient.fetchQuery(calendarQuery()),
  head: () => ({ meta: [{ title: `Calendar · NextMajor` }] }),
  pendingComponent: CalendarLoading,
  errorComponent: CalendarError,
  component: CalendarPage,
});
