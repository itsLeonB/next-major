import { createServerFn } from '@tanstack/react-start';
import { catalogInput } from '../catalog/source';
import { readCalendar } from './calendar.server';

export const getCalendar = createServerFn({ method: 'GET' }).validator(catalogInput)
  .handler(({ data }) => readCalendar(data.language));
