import { createServerFn } from '@tanstack/react-start';
import { catalogInput } from './source';
import { readOpportunity } from './catalog.server';

export const getOpportunity = createServerFn({ method: 'GET' })
  .validator(catalogInput)
  .handler(({ data }) => readOpportunity(data.language));
