import { display } from './application-dates';
import type { Verification } from './yaml-source';

export const verificationLabel = { confirmed: 'Confirmed', unconfirmed: 'Unconfirmed — check the sources before acting.', conflicting: 'Conflicting sources — check before acting.' };

export function VerificationSources({ value, label }: { value: Verification; label: string }) {
  const outcome = { unchanged: 'Unchanged', failed: 'Failed', verified: 'Officially verified', conflicting: 'Conflicting facts' };
  const official = new Set(value.officialSourceUrls.map(url => new URL(url).href));
  return <div className="mt-2 text-sm text-muted-foreground">
    <p className={value.status !== 'confirmed' ? 'font-semibold text-foreground' : undefined}>{label}: {verificationLabel[value.status]}</p>
    {value.lastCheckedAt && <p>Last checked: <time dateTime={value.lastCheckedAt}>{value.lastCheckedAt}</time></p>}
    {value.lastVerifiedAt && <p>Last successful official verification: <time dateTime={value.lastVerifiedAt}>{value.lastVerifiedAt}</time></p>}
    {value.lastCheckOutcome && <p>Last check result: {outcome[value.lastCheckOutcome]}</p>}
    {value.sourceUrls.some(url => !official.has(new URL(url).href)) && <p className="mt-2 font-semibold text-foreground">Secondary evidence — check official sources before acting.</p>}
    <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">{value.sourceUrls.map((url, index) => <li key={url}>
      <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${label} source ${index + 1}`} className="text-primary underline underline-offset-4">{new URL(url).hostname} · {index + 1}</a>
      {' · '}{official.has(new URL(url).href) ? 'Official source' : 'Secondary source'}
    </li>)}</ul>
    {value.conflicts?.map(conflict => <div key={conflict.field} className="mt-3">
      <p className="font-semibold text-foreground">{conflict.field}{conflict.previousValue ? ` — prior value retained: ${display(conflict.previousValue)}` : ' — no prior value recorded'}</p>
      <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">{conflict.claims.map((claim, index) => <li key={`${claim.sourceUrl}-${index}`}>
        <a href={claim.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`${label} ${conflict.field} claim ${index + 1}`} className="text-primary underline underline-offset-4">{claim.value} · {new URL(claim.sourceUrl).hostname}</a>
      </li>)}</ul>
    </div>)}
  </div>;
}
