import type { StudyMatch } from './study-match';
import { FundingDetails } from './funding-details';
import { FindingSources } from './verification-sources';

export function MatchAssumptions({ match }: { match: StudyMatch }) {
  const assumptions = match.activeConditions.flatMap((key) => {
    if (key === 'teachingLanguage') return [];
    const fact = match.findings?.[key];
    return fact?.confidence === 'assumed' ? [{ key, fact }] : [];
  });
  if (!assumptions.length && !match.pastTerms) return null;
  return (
    <div className="my-3 grid gap-3 text-sm wrap-anywhere">
      {match.pastTerms && (
        <div>
          <strong>{match.pastTerms.year} terms · No new application confirmed</strong>
          <p>Assumption: {match.pastTerms.assumption}</p>
          <p>Still to check: {match.pastTerms.gap}</p>
          <FindingSources sources={match.pastTerms.sources} />
        </div>
      )}
      {assumptions.map(({ key, fact }) => (
        <div key={key}>
          {key === 'residence' && 'rule' in fact && (
            <p>
              <strong>Residence condition:</strong> {fact.rule}
            </p>
          )}
          {'assessment' in fact && <FundingDetails fact={fact} />}
          <p>Assumption: {fact.assumption}</p>
          <p>Still to check: {fact.gap}</p>
          <FindingSources sources={fact.sources} />
        </div>
      ))}
    </div>
  );
}
