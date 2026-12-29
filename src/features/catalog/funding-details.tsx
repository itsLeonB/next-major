import type { StudyOption } from './yaml-source';

type Fact = NonNullable<NonNullable<StudyOption['findings']>['fullFunding']>;
const number = new Intl.NumberFormat('en-GB');

export function FundingDetails({ fact }: { fact: Fact }) {
  const a = 'assessment' in fact && fact.assessment;
  const verdict =
    fact.confidence === 'assumed'
      ? a && a.basis === 'qualitative'
        ? 'qualitative assumption'
        : 'supported estimate'
      : 'result' in fact && fact.result === 'fail'
        ? 'documented shortfall'
        : fact.confidence;
  const budget = a && (a.basis === 'qualitative' ? a.knownBudget : a);
  return (
    <div>
      <strong>Full Funding: {verdict}</strong>
      {a && a.basis === 'qualitative' && (
        <>
          {fact.confidence === 'assumed' && (
            <p>
              <strong>Funding coverage is assumed; costs remain unchecked.</strong>
            </p>
          )}
          <p>
            Basis:{' '}
            {a.method === 'provider-label'
              ? 'Provider label, not a verified budget'
              : 'Qualitative inference, not a verified budget'}
          </p>
          <p>Claim: “{a.claim}”</p>
          <p>
            Scope: {a.scope} · {a.place} · {a.period}
          </p>
          <p>Unchecked costs or duration: {a.uncheckedCosts}</p>
          <p>Limits: {a.limits}</p>
        </>
      )}
      {budget && (
        <>
          <p>
            {budget.place} · {budget.period} · {budget.currency}
          </p>
          <p>
            Stipend: {number.format(budget.stipend)} · Tuition waiver:{' '}
            {number.format(budget.tuitionWaiver)}
          </p>
          <p>
            Tuition: {number.format(budget.tuition)} · Mandatory fees:{' '}
            {number.format(budget.mandatoryFees)} · Taxes: {number.format(budget.taxes)}
          </p>
          <p>
            Housing: {number.format(budget.housing)} · Living costs excluding housing:{' '}
            {number.format(budget.livingExcludingHousing)}
          </p>
          <p>Limits: {budget.limits}</p>
          {budget.zeroCostEvidence?.housing && (
            <p>Zero housing cost evidence: {budget.zeroCostEvidence.housing}</p>
          )}
          {budget.zeroCostEvidence?.livingExcludingHousing && (
            <p>Zero living cost evidence: {budget.zeroCostEvidence.livingExcludingHousing}</p>
          )}
        </>
      )}
    </div>
  );
}
