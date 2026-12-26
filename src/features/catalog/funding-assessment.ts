import { z } from 'zod';

const text = z.string().trim().min(1);
const amount = z.number().nonnegative();

// The researcher normalizes the whole comparison to one place, currency and period.
export const fundingAssessment = z.strictObject({
  place: text, period: text, currency: z.enum(Intl.supportedValuesOf('currency')), limits: text,
  stipend: amount, tuitionWaiver: amount, taxes: amount,
  tuition: amount, mandatoryFees: amount, housing: amount, livingExcludingHousing: amount,
}).refine(a => a.tuitionWaiver <= a.tuition, 'Waiver exceeds tuition');

// Check the recorded verdict at publication only. A waiver cannot pay other costs.
export function consistentFunding(fact: { result: 'pass' | 'fail'; assessment: z.infer<typeof fundingAssessment> } | { confidence: 'unknown' | 'conflicting' }) {
  if (!('result' in fact)) return true;
  const a = fact.assessment;
  const costs = a.tuition - a.tuitionWaiver + a.mandatoryFees + a.housing + a.livingExcludingHousing + a.taxes;
  return (fact.result === 'pass') === (a.stipend > 0 && a.stipend >= costs);
}
