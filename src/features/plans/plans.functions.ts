import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { listPlans, readPlan, savePlan } from './plans.server';

const sessionInput = z.object({ initiatingSessionId: z.string().min(1).max(200) }).strict();
const opportunityInput = sessionInput.extend({ opportunityId: z.string().min(1).max(200) }).strict();
const planInput = sessionInput.extend({ planId: z.uuid() }).strict();
export const getPlans = createServerFn({ method: 'GET' }).validator(sessionInput).handler(({ data }) => listPlans(data.initiatingSessionId));
export const getPlan = createServerFn({ method: 'GET' }).validator(planInput).handler(({ data }) => readPlan(data.initiatingSessionId, data.planId));
export const createPlan = createServerFn({ method: 'POST' }).validator(opportunityInput).handler(({ data }) => savePlan(data.initiatingSessionId, data.opportunityId));
