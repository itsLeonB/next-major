import { z } from 'zod';

const text = z.string().trim().min(1);
const amount = z.number().nonnegative();

// The researcher normalizes the whole comparison to one place, currency and period.
const numericFunding = z
  .strictObject({
    basis: z.literal('numeric').optional(),
    place: text,
    period: text,
    currency: z.enum(Intl.supportedValuesOf('currency')),
    limits: text,
    stipend: amount,
    tuitionWaiver: amount,
    taxes: amount,
    tuition: amount,
    mandatoryFees: amount,
    housing: amount,
    livingExcludingHousing: amount,
    zeroCostEvidence: z
      .strictObject({ housing: text.optional(), livingExcludingHousing: text.optional() })
      .optional(),
  })
  .refine((a) => a.tuitionWaiver <= a.tuition, 'Waiver exceeds tuition');

export const fundingAssessment = z.union([
  numericFunding,
  z.strictObject({
    basis: z.literal('qualitative'),
    method: z.enum(['provider-label', 'inference']),
    claim: text,
    scope: text,
    place: text,
    period: text,
    limits: text,
    uncheckedCosts: text,
    knownBudget: numericFunding.optional(),
  }),
]);

// Check the recorded verdict at publication only. A waiver cannot pay other costs.
export function consistentFunding(
  fact:
    | {
        result: 'pass' | 'fail';
        confidence: 'confirmed' | 'assumed';
        assessment: z.infer<typeof fundingAssessment>;
      }
    | { confidence: 'unknown' | 'conflicting' },
): boolean {
  if (!('result' in fact)) return true;
  const a = fact.assessment;
  if (a.basis === 'qualitative')
    return (
      (fact.result === 'fail' || fact.confidence === 'assumed') &&
      (!a.knownBudget || consistentFunding({ ...fact, assessment: a.knownBudget }))
    );
  if (
    fact.result === 'pass' &&
    ((a.housing === 0 && !a.zeroCostEvidence?.housing) ||
      (a.livingExcludingHousing === 0 && !a.zeroCostEvidence?.livingExcludingHousing))
  )
    return false;
  const costs =
    a.tuition - a.tuitionWaiver + a.mandatoryFees + a.housing + a.livingExcludingHousing + a.taxes;
  return (fact.result === 'pass') === (a.stipend > 0 && a.stipend >= costs);
}
