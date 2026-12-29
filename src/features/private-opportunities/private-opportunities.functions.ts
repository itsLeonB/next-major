import { createServerFn } from '@tanstack/react-start';
import { createPrivateInput, editPrivateInput } from './private-opportunity';
import { createPrivateOpportunity, editPrivateOpportunity } from './private-opportunities.server';
export const addPrivateOpportunity = createServerFn({ method: 'POST' })
  .validator(createPrivateInput)
  .handler(({ data }) => createPrivateOpportunity(data));
export const updatePrivateOpportunity = createServerFn({ method: 'POST' })
  .validator(editPrivateInput)
  .handler(({ data }) => editPrivateOpportunity(data));
