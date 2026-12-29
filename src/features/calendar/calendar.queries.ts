import { queryOptions } from '@tanstack/react-query';
import { catalogVersion } from '../catalog/static-catalog';
import { getCalendar } from './calendar.functions';

export const calendarQuery = () =>
  queryOptions({
    queryKey: ['catalog', catalogVersion, 'calendar'],
    queryFn: () => getCalendar({ data: { version: catalogVersion } }),
    retry: false,
    staleTime: 0,
  });
