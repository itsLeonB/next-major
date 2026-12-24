import { queryOptions } from '@tanstack/react-query';
import { getCalendar } from './calendar.functions';

export const calendarQuery = () => queryOptions({
  queryKey: ['catalog', 'calendar'], queryFn: () => getCalendar({ data: {} }), retry: false, staleTime: 0,
});
