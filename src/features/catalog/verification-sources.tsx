import { display } from './application-dates';
import type { Fact, Verification } from './yaml-source';

export const verificationLabel = {
  confirmed: 'Confirmed',
  unconfirmed: 'Unconfirmed — check the sources before acting.',
  conflicting: 'Conflicting sources — check before acting.',
};

export function FindingSources({
  sources,
}: {
  sources: { url: string; checkedAt: string; excerpt?: string }[];
}) {
  return sources.map(({ url, checkedAt, excerpt }, i) => (
    <div key={i}>
      {excerpt && <blockquote>“{excerpt}”</blockquote>}
      <a
        className="inline-flex min-h-6 items-center text-primary underline underline-offset-4"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {new URL(url).hostname} · checked <time dateTime={checkedAt}>{checkedAt}</time>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  ));
}

function displayFact(value: Fact) {
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value))
    return (
      value
        .map((item) =>
          typeof item === 'string'
            ? item
            : item.name +
              ': ' +
              ('period' in item
                ? display(item.period.start) + ' to ' + display(item.period.end)
                : display(item.date)),
        )
        .join(', ') || 'None'
    );
  if ('date' in value) return display(value);
  if ('opens' in value || 'closes' in value)
    return display(value.opens) + ' to ' + display(value.closes);
  if ('city' in value || 'rankings' in value)
    return (
      [
        value.city,
        ...(value.rankings?.map(
          (rank) => rank.system.toUpperCase() + ' ' + rank.year + ': ' + rank.rank,
        ) ?? []),
      ]
        .filter(Boolean)
        .join(', ') || 'Unknown'
    );
  return 'Unknown';
}

export function VerificationSources({ value, label }: { value: Verification; label: string }) {
  const outcome = {
    unchanged: 'Unchanged',
    failed: 'Failed',
    verified: 'Officially verified',
    conflicting: 'Conflicting facts',
  };
  const official = new Set(value.officialSourceUrls.map((url) => new URL(url).href));
  return (
    <div className="mt-2 text-sm text-muted-foreground">
      <p className={value.status !== 'confirmed' ? 'font-semibold text-foreground' : undefined}>
        {label}: {verificationLabel[value.status]}
      </p>
      {value.lastCheckedAt && (
        <p>
          Last checked: <time dateTime={value.lastCheckedAt}>{value.lastCheckedAt}</time>
        </p>
      )}
      {value.lastVerifiedAt && (
        <p>
          Last successful official verification:{' '}
          <time dateTime={value.lastVerifiedAt}>{value.lastVerifiedAt}</time>
        </p>
      )}
      {value.lastCheckOutcome && <p>Last check result: {outcome[value.lastCheckOutcome]}</p>}
      {value.sourceUrls.some((url) => !official.has(new URL(url).href)) && (
        <p className="mt-2 font-semibold text-foreground">
          Secondary evidence — check official sources before acting.
        </p>
      )}
      <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
        {value.sourceUrls.map((url, index) => (
          <li key={url}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${label} source ${index + 1}: ${new URL(url).hostname} · ${index + 1}`}
              className="text-primary underline underline-offset-4"
            >
              {new URL(url).hostname} · {index + 1}
            </a>
            {' · '}
            {official.has(new URL(url).href) ? 'Official source' : 'Secondary source'}
          </li>
        ))}
      </ul>
      {value.conflicts?.map((conflict) => (
        <div key={conflict.field} className="mt-3">
          <p className="font-semibold text-foreground">
            {conflict.field}
            {conflict.previousValue !== undefined
              ? ` — prior value retained: ${displayFact(conflict.previousValue)}`
              : ' — no prior value recorded'}
          </p>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
            {conflict.claims.map((claim, index) => (
              <li key={`${claim.sourceUrl}-${index}`}>
                <a
                  href={claim.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${label} ${conflict.field} claim ${index + 1}: ${displayFact(claim.value)} · ${new URL(claim.sourceUrl).hostname}`}
                  className="text-primary underline underline-offset-4"
                >
                  {displayFact(claim.value)} · {new URL(claim.sourceUrl).hostname}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
