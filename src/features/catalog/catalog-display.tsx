import { countryNames } from './country-names';
import type { OptionSummary } from './yaml-source';
import { Badge } from '../../components/ui/badge';
import type { PublicOpportunity } from './source';

import { degreeName } from '../goals/goals';
import { cn } from '../../lib/utils';
import { selectTeachingLanguageDisclosure } from './teaching-language';
import { FindingSources, VerificationSources } from './verification-sources';

export function TeachingLanguages(subject: Parameters<typeof selectTeachingLanguageDisclosure>[0]) {
  const { locations, evidence, university } = selectTeachingLanguageDisclosure(subject);
  return (
    <>
      {locations.map((location) => (
        <div key={location.country} className="text-sm text-muted-foreground">
          <p>
            Teaching languages: {location.languages.join(', ') || 'Unknown'} ·{' '}
            {countryNames([location.country])}
          </p>
          {location.countryDefault && (
            <>
              <p>
                Country default — {university ? 'university teaching languages' : 'course language'}{' '}
                not verified
              </p>
              {location.sourceUrls?.map((url, index) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mr-2 text-primary underline"
                >
                  {countryNames([location.country])} language source {index + 1}:{' '}
                  {new URL(url).hostname}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ))}
            </>
          )}
        </div>
      ))}
      {evidence.map((fact, index) => (
        <div key={index} className="text-sm text-muted-foreground">
          {(fact.teachingLanguages || fact.teachingLanguage) && (
            <p>
              Recorded teaching languages:{' '}
              {fact.teachingLanguages?.join(', ') ?? fact.teachingLanguage}
            </p>
          )}
          {fact.teachingLanguageAssumption && <p>Assumption: {fact.teachingLanguageAssumption}</p>}
          {fact.finding && (
            <>
              <p>
                Original language finding:{' '}
                {'result' in fact.finding && fact.finding.result === 'fail'
                  ? 'not eligible'
                  : fact.finding.confidence}
              </p>
              {'assumption' in fact.finding && <p>Assumption: {fact.finding.assumption}</p>}
              {'gap' in fact.finding && <p>Still to check: {fact.finding.gap}</p>}
              {fact.finding.sources && <FindingSources sources={fact.finding.sources} />}
            </>
          )}
          {fact.verification && (
            <VerificationSources
              value={fact.verification}
              label={fact.scope === 'program' ? 'Degree Program language' : 'Teaching language'}
            />
          )}
        </div>
      ))}
    </>
  );
}

export function StudyTerms({ option }: { option: OptionSummary }) {
  return (
    <div className="mb-3 text-sm text-study">
      {option.degreeProgramName && option.confidence.degreeProgramId ? (
        <strong>{option.degreeProgramName}</strong>
      ) : (
        !option.degreeProgramId &&
        option.subject &&
        option.confidence.subject && <strong>Eligible field, no course verified</strong>
      )}
      <p>
        {degreeName(option.degreeLevel)} {option.studyMode}
      </p>
      <p>
        {[
          option.subject,
          option.language.locations.flatMap((location) => location.languages).join(', '),
          countryNames([option.destinationCountry]),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <TeachingLanguages option={option} />
      {option.sourceUrl && (
        <a
          href={option.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline"
        >
          Study terms
        </a>
      )}
    </div>
  );
}

export const applicationMethodText = {
  'separate-application': 'Separate application',
  'automatic-consideration': 'Automatic consideration — no separate scholarship application',
  nomination: 'Nomination',
  unknown: 'Unknown — check the official source',
};
export function listingType(p: PublicOpportunity) {
  return p.catalogSummary?.kind === 'admission'
    ? 'Admission Opportunity'
    : p.type === 'university'
      ? 'University'
      : 'Scholarship';
}
export function CatalogGeography({
  opportunity: p,
  showLanguages = true,
}: {
  opportunity: PublicOpportunity;
  showLanguages?: boolean;
}) {
  const summary = p.catalogSummary;
  if (!summary) return null;
  const languages = showLanguages && <TeachingLanguages listing={p} />;
  if (summary.kind === 'university') return languages;
  return (
    <div className="my-3 grid gap-2 text-sm text-muted-foreground">
      {languages}
      <p>Study destinations: {countryNames(summary.destinations)}</p>
      {!summary.destinationsComplete && (
        <p>Destination list may be incomplete; other destinations are not ruled out.</p>
      )}
      <p>Provider country: {countryNames(summary.providerCountries) || 'Unknown'}</p>
      <p>
        Nationality rules:{' '}
        {summary.eligibleNationalities === undefined
          ? summary.studyOptions
            ? 'Check the Study Option rules'
            : 'Unknown — check the official source'
          : summary.eligibleNationalities.length
            ? countryNames(summary.eligibleNationalities)
            : 'No nationality restrictions'}
      </p>
      <p>Application method: {applicationMethodText[summary.applicationMethod ?? 'unknown']}</p>
    </div>
  );
}
export function degreeText(opportunity: Pick<PublicOpportunity, 'levels'>) {
  return opportunity.levels.length
    ? opportunity.levels.map(degreeName).join(' / ')
    : 'Check study levels with the university';
}
export function Logo({
  opportunity,
}: {
  opportunity: Pick<PublicOpportunity, 'logoPath' | 'logoLabel' | 'logoDark'>;
}) {
  return (
    <div
      className={cn(
        'institution-logo flex h-12 w-[116px] shrink-0 items-center rounded-lg bg-white p-[7px]',
        opportunity.logoDark && 'rounded-[7px] bg-[#233c59] px-[9px]',
      )}
    >
      <img
        src={opportunity.logoPath}
        alt={opportunity.logoLabel}
        width="126"
        height="64"
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-auto max-h-full w-auto max-w-full object-contain object-left"
      />
    </div>
  );
}
export function rankings(opportunity: PublicOpportunity) {
  return [
    {
      key: 'qs',
      label: 'QS World University Rankings',
      year: opportunity.qsYear,
      rank: opportunity.qsRank,
      url: opportunity.qsSource,
    },
    {
      key: 'the',
      label: 'Times Higher Education World University Rankings',
      year: opportunity.theYear,
      rank: opportunity.theRank,
      url: opportunity.theSource,
    },
  ].filter((item) => item.rank);
}
export function RankingBadges({ opportunity }: { opportunity: PublicOpportunity }) {
  return rankings(opportunity).map((item) => (
    <Badge
      key={item.key}
      className={cn(
        'leading-[1.55] inline-flex max-w-full rounded-[6px] border px-2 py-[5px] text-[13px] font-semibold',
        item.key === 'qs'
          ? 'border-[#eed49d] bg-[#fff5df] text-[#815517]'
          : 'border-[#d7d9ef] bg-[#f2f1fb] text-[#40366f]',
      )}
    >
      {item.key.toUpperCase()} {item.year} · {item.rank}
    </Badge>
  ));
}
