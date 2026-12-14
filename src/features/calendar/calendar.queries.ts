import { queryOptions } from '@tanstack/react-query';
import { getCalendar } from './calendar.functions';
import type { Language } from '../catalog/source';

export const calendarQuery = (language: Language) => queryOptions({
  queryKey: ['catalog', 'calendar', language], queryFn: () => getCalendar({ data: { language } }), retry: false, staleTime: 0,
});
