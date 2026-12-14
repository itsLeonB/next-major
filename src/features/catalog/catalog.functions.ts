import { createServerFn } from '@tanstack/react-start';
import { catalogReadInput, detailInput, comparisonInput } from './source';
import { readCatalog, readOpportunity, readComparison } from '../../db/catalog.server';

export const getCatalog = createServerFn({ method: 'GET' })
  .validator(catalogReadInput)
  .handler(({ data }) => readCatalog(data.language, data.filters));
export const getOpportunity = createServerFn({ method: 'GET' })
  .validator(detailInput)
  .handler(({ data }) => readOpportunity(data.language, data.id));
export const getComparison = createServerFn({ method: 'GET' })
  .validator(comparisonInput)
  .handler(({ data }) => readComparison(data.language, data.ids));
