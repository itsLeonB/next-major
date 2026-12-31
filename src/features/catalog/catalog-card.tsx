import type { MouseEvent } from 'react';
import type { PublicOpportunity } from './source';

import { Button } from '../../components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Icon } from '../../components/icon';
import { countryNames } from './country-names';
import {
  StudyTerms,
  CatalogGeography,
  listingType,
  Logo,
  degreeText,
  RankingBadges,
} from './catalog-display';
import { verificationLabel } from './verification-sources';
import { SavePlanButton } from '../plans/save-button';
import { MatchAssumptions } from './match-assumptions';

export function CatalogCard({
  opportunity: p,
  match,
  compared,
  onCompare,
  onDetail,
  reasons = [],
}: {
  match?: import('./study-match').StudyMatch;
  reasons?: string[];
  opportunity: PublicOpportunity;
  compared: boolean;
  onCompare: () => void;
  onDetail: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const status = p.catalogSummary?.verificationStatus;
  const university = p.type === 'university' && p.catalogSummary?.kind !== 'admission';
  const provider = !university && p.provider.trim().toLowerCase() !== p.name.trim().toLowerCase();
  return (
    <Card
      as="article"
      aria-labelledby={'name-' + p.id}
      data-opportunity={p.id}
      className="motion-element min-w-0 [&_.institution-logo]:max-w-[calc(100%-52px)] backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:[backdrop-filter:blur(6px)] motion-safe:animate-reveal"
    >
      <CardHeader>
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <Logo opportunity={p} />
          <SavePlanButton opportunityId={p.id} kind={p.catalogSummary!.kind} name={p.name} />
        </div>
        <div className="mx-5 mt-[15px] mb-[5px] flex items-start gap-[6px] text-[13px] text-muted-foreground [&_.icon]:size-[15px]">
          <Icon name={university ? 'school' : 'sparkles'} />
          <span>
            {listingType(p).toUpperCase()} ·{' '}
            {match ? countryNames([match.destinationCountry]) : p.country}
          </span>
        </div>
        <CardTitle id={'name-' + p.id}>
          <Button variant="title" onClick={onDetail}>
            {p.name}
          </Button>
        </CardTitle>
        {provider && <CardDescription>{p.provider}</CardDescription>}
      </CardHeader>
      <CardContent>
        <div className="my-3 flex flex-wrap items-center gap-[6px]">
          {university ? (
            <RankingBadges opportunity={p} />
          ) : (
            p.fundingTag && <Badge>{p.fundingTag}</Badge>
          )}
        </div>
        {!match && (
          <div className="mb-4 grid gap-2 text-[14px] text-study [&_p]:flex [&_p]:items-start [&_p]:gap-2 [&_.icon]:mt-[2px] [&_.icon]:size-[17px] [&_.icon]:text-[#596e78]">
            <p>
              <Icon name="school" />
              <span>
                {degreeText(p)}
                {p.studyType ? ' · ' + p.studyType : ''}
              </span>
            </p>
            {university && (
              <p>
                <Icon name="location" />
                <span>{[p.city, p.country].filter(Boolean).join(', ')}</span>
              </p>
            )}
          </div>
        )}
        {status && status !== 'confirmed' && (
          <p className="mb-3 text-sm font-semibold text-foreground">{verificationLabel[status]}</p>
        )}
        {match && (
          <p className="mb-3 text-sm font-semibold">
            {match.label}
            {match.pastYear && ' · ' + match.pastYear + ' terms'}
          </p>
        )}
        {match && (
          <>
            <StudyTerms option={match} />
            <MatchAssumptions match={match} />
          </>
        )}
        <CatalogGeography opportunity={p} showLanguages={!match} />
        {!university && <p className="mb-4 text-[14px] text-muted-foreground">{p.cardSummary}</p>}
        {reasons.length > 0 && (
          <div className="mb-4 flex items-start gap-[6px] text-[13px] text-[#5d5149] [&_.icon]:mt-[2px] [&_.icon]:size-4">
            <Icon name="check" />
            <span>{reasons.join(' · ')}</span>
          </div>
        )}
      </CardContent>
      <CardFooter className="border-[rgba(197,181,168,.42)]">
        <label className="flex min-h-11 items-center gap-2 text-[14px]">
          <input
            type="checkbox"
            checked={compared}
            onChange={onCompare}
            aria-label={'Compare ' + p.name}
            className="size-[18px] accent-primary"
          />
          {'Compare'}
        </label>
        <Button variant="outline" onClick={onDetail}>
          {'View details'}
        </Button>
      </CardFooter>
    </Card>
  );
}
