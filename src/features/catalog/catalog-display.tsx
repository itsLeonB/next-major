import { countryNames } from './country-names';
import type { OptionSummary } from './yaml-source';
import { Badge } from '../../components/ui/badge';
import type { PublicOpportunity } from './source';

import { degreeName } from '../goals/goals';
import { cn } from '../../lib/utils';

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
        {[option.subject, option.teachingLanguage, countryNames([option.destinationCountry])]
          .filter(Boolean)
          .join(' · ')}
      </p>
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
export function CatalogGeography({ opportunity: p }: { opportunity: PublicOpportunity }) {
  const summary = p.catalogSummary;
  if (!summary || summary.kind === 'university') return null;
  return (
    <div className="my-3 grid gap-2 text-sm text-muted-foreground">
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
