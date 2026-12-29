import { createServerFn } from '@tanstack/react-start';
import { targetInput } from './catalog-target';
import {
  updateTarget,
  listPlans,
  readPlan,
  saveTargets,
  updateCheck,
  updateNotes,
  studentProgress,
} from './plans.server';
import {
  sessionInput,
  planInput,
  checkInput,
  noteInput,
  catalogTarget,
  comparisonInput,
} from './preparation';

const opportunityInput = sessionInput.extend(catalogTarget.shape);
export const getPlans = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(({ data }) => listPlans(data.initiatingSessionId));
export const getPlan = createServerFn({ method: 'GET' })
  .validator(planInput)
  .handler(({ data }) => readPlan(data.initiatingSessionId, data.planId));
export const createPlan = createServerFn({ method: 'POST' })
  .validator(opportunityInput)
  .handler(async ({ data }) => (await saveTargets(data.initiatingSessionId, [data])).plans[0]);
export const createComparedPlans = createServerFn({ method: 'POST' })
  .validator(comparisonInput)
  .handler(({ data }) => saveTargets(data.initiatingSessionId, data.targets));
export const changePlanTarget = createServerFn({ method: 'POST' })
  .validator(targetInput)
  .handler(({ data }) => updateTarget(data.initiatingSessionId, data));
export const setPreparationCheck = createServerFn({ method: 'POST' })
  .validator(checkInput)
  .handler(({ data }) =>
    updateCheck(data.initiatingSessionId, data.planId, data.key, data.checked),
  );
export const savePlanNotes = createServerFn({ method: 'POST' })
  .validator(noteInput)
  .handler(({ data }) =>
    updateNotes(data.initiatingSessionId, data.planId, data.notes, data.version),
  );
export const getProgress = createServerFn({ method: 'GET' })
  .validator(sessionInput)
  .handler(({ data }) => studentProgress(data.initiatingSessionId));
