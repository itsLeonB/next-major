import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { catalogVersion } from '../catalog/static-catalog';
import { readCalendar } from '../../db/calendar.server';

export const getCalendar = createServerFn({ method: 'GET' })
  .validator(z.strictObject({ version: z.literal(catalogVersion) }))
  .handler(() => readCalendar());
