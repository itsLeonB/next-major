import { createServerFn } from '@tanstack/react-start';
import { lifecycleInput } from './lifecycle';
import { updatePlanLifecycle } from './lifecycle.server';

export const savePlanLifecycle = createServerFn({ method: 'POST' })
  .validator(lifecycleInput)
  .handler(({ data }) => {
    const { initiatingSessionId, planId, ...change } = data;
    return updatePlanLifecycle(initiatingSessionId, planId, change);
  });
