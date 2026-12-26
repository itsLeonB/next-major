import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { targetInput } from './catalog-target';
import { updateTarget, listPlans, readPlan, savePlan, saveComparison, updateCheck, updateNotes, studentProgress } from './plans.server';
import { sessionInput, planInput, checkInput, noteInput, comparisonInput } from './preparation';

const opportunityInput = sessionInput.extend({ opportunityId: z.string().min(1).max(200) }).strict();
export const getPlans = createServerFn({ method: 'GET' }).validator(sessionInput).handler(({ data }) => listPlans(data.initiatingSessionId));
export const getPlan = createServerFn({ method: 'GET' }).validator(planInput).handler(({ data }) => readPlan(data.initiatingSessionId, data.planId));
export const createPlan = createServerFn({ method: 'POST' }).validator(opportunityInput).handler(({ data }) => savePlan(data.initiatingSessionId, data.opportunityId));
export const createComparedPlans = createServerFn({ method: 'POST' }).validator(comparisonInput).handler(({ data }) => saveComparison(data.initiatingSessionId, data.opportunityIds));
export const changePlanTarget = createServerFn({ method: 'POST' }).validator(targetInput).handler(({ data }) => updateTarget(data.initiatingSessionId, data));
export const setPreparationCheck = createServerFn({ method: 'POST' }).validator(checkInput).handler(({ data }) => updateCheck(data.initiatingSessionId, data.planId, data.key, data.checked));
export const savePlanNotes = createServerFn({ method: 'POST' }).validator(noteInput).handler(({ data }) => updateNotes(data.initiatingSessionId, data.planId, data.notes, data.version));
export const getProgress = createServerFn({ method: 'GET' }).validator(sessionInput).handler(({ data }) => studentProgress(data.initiatingSessionId));
