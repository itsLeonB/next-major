import { ScrollArea } from '@base-ui/react/scroll-area';
import { Alert } from '../../components/ui/alert';
import { useRef, type ReactNode, type RefObject } from 'react';
import type { ApplicationRound } from './yaml-source';
import { ApplicationDates } from './application-dates';
import { VerificationSources } from './verification-sources';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { opportunityQuery, comparisonQuery, programQuery } from './catalog.queries';
import { countryNames } from './country-names';
import { CatalogGeography, degreeText, listingType, Logo, rankings } from './catalog-display';

import { MatchDetails } from './match-details';
import { MatchAssumptions } from './match-assumptions';
import { StudyTerms, TeachingLanguages } from './catalog-display';
import type { StudyMatch } from './study-match';
import { catalogSearch } from './source';
import type { PublicOpportunity } from './source';
import { SavePlanButton } from '../plans/save-button';
import { ComparisonSave } from '../plans/comparison-save';
import { useStudent } from '../auth/auth-provider';
import { goalsQuery } from '../goals/goals.queries';
import { emptyProfile, preferenceReasons } from '../goals/goals';

export function CatalogModal({
  title,
  description,
  children,
  footer,
  wide = false,
  finalFocus,
  className,
  initialFocus,
  feedback,
}: {
  feedback?: ReactNode;
  initialFocus?: RefObject<HTMLElement | null>;
  className?: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <DialogContent
      showCloseButton={false}
      finalFocus={finalFocus}
      initialFocus={initialFocus ?? titleRef}
      render={(props, state) => <div {...props} inert={state.nestedDialogOpen} />}
      className={cn(
        'catalog-modal flex max-h-[calc(100dvh-40px)] w-[640px] max-w-[calc(100%-38px)] flex-col gap-0 overflow-hidden rounded-2xl border-white/[.94] bg-white/[.94] bg-[linear-gradient(140deg,#ffffff99,transparent_70%)] p-0 shadow-[0_14px_38px_#31353c1f,0_2px_6px_#31353c0a,inset_0_1px_0_#fff] backdrop-blur-[20px] backdrop-saturate-[108%] [@media(width<=540px)]:max-h-[calc(100dvh-24px)] [@media(width<=540px)]:w-[calc(100%-20px)] [@media(width<=540px)]:rounded-[14px] [@media(height<=420px)]:max-h-[calc(100dvh-12px)]',
        wide && 'w-[960px]',
        className,
      )}
    >
      <DialogHeader className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-[14px] border-b border-border bg-white/[.36] px-6 py-5 [@media(width<=540px)]:gap-2 [@media(width<=540px)]:px-[18px] [@media(width<=540px)]:py-[17px] [@media(height<=420px)]:py-3">
        <div>
          <DialogTitle
            ref={titleRef}
            tabIndex={-1}
            className="text-[22px] leading-[1.35] tracking-[-.025em] [@media(width<=540px)]:text-xl"
          >
            {title}
          </DialogTitle>
          <DialogDescription className="mt-[7px] text-[14px] [@media(width<=360px)]:text-[13px] [@media(height<=420px)]:hidden">
            {description}
          </DialogDescription>
        </div>
        <DialogClose render={<Button variant="outline" size="icon" aria-label={'Close dialog'} />}>
          <Icon name="close" />
        </DialogClose>
        {feedback}
      </DialogHeader>
      <div className="catalog-modal-body min-h-0 overflow-y-auto overscroll-contain px-6 py-[22px] [scrollbar-width:none] [&::-webkit-scrollbar]:w-0 [@media(width<=540px)]:p-[18px]">
        {children}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-[10px] rounded-b-2xl border-t border-border bg-white/[.36] px-6 py-4 [@media(width<=540px)]:gap-2 [@media(width<=540px)]:px-[18px] [@media(width<=540px)]:py-[14px] [@media(width<=360px)]:p-3 [@media(width<=360px)]:[&>button]:flex-1 [@media(height<=420px)]:py-[10px]">
        {footer || <DialogClose render={<Button variant="outline" />}>{'Back'}</DialogClose>}
      </div>
    </DialogContent>
  );
}
const sectionClass =
  'mt-[22px] [&>h3]:mb-[10px] [&>h3]:text-[17px] [&>h3]:leading-[1.25] [&>h3]:font-bold [&>h3]:tracking-[-.015em] [&>p]:text-[15px] [&>p]:text-muted-foreground';
const infoClass =
  'flex items-start gap-[10px] rounded-[10px] border border-[#d8e0e4] bg-[#f0f4f6] px-4 py-[14px] text-[14px] text-[#435c6a] [&>.icon]:mt-[2px] [&>.icon]:shrink-0';
function QueryFeedback({ error, retry }: { error: boolean; retry: () => void }) {
  return error ? (
    <div role="alert">
      <p>{'Could not load opportunities.'}</p>
      <Button variant="outline" onClick={retry}>
        {'Try again'}
      </Button>
    </div>
  ) : (
    <output className="block">{'Loading opportunities…'}</output>
  );
}
export function OpportunityDetail({
  id,
  match,
  finalFocus,
  onCalendar,
}: {
  id: string;
  match?: import('./study-match').StudyMatch;
  finalFocus: RefObject<HTMLElement | null>;
  onCalendar?: () => void;
}) {
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const query = useQuery(opportunityQuery(id));
  const p = query.isError ? undefined : query.data;
  const country = match ? countryNames([match.destinationCountry]) : p?.country;
  const standaloneUniversity = p?.catalog?.kind === 'provider';
  const reasons = p ? preferenceReasons(p, goals.data?.profile ?? emptyProfile) : [];
  return (
    <CatalogModal
      finalFocus={finalFocus}
      title={p?.name || 'Loading opportunities…'}
      description={
        p
          ? [p.city, country, p.levels.map((level) => degreeText({ levels: [level] })).join(' / ')]
              .filter(Boolean)
              .join(' · ')
          : ''
      }
      footer={
        <>
          <DialogClose render={<Button variant="outline" />}>{'Back'}</DialogClose>
          {p && (
            <SavePlanButton opportunityId={id} kind={p.catalogSummary!.kind} name={p.name}>
              {'Save & start a plan'}
            </SavePlanButton>
          )}
        </>
      }
    >
      {!p ? (
        <QueryFeedback error={query.isError} retry={() => void query.refetch()} />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-[18px]">
            <Logo opportunity={p} />
            <div>
              <Badge>{listingType(p)}</Badge>
              <p className="mt-[7px] text-[14px] text-muted-foreground">
                {p.provider} · {country}
              </p>
            </div>
          </div>
          {p.catalog && p.catalog.verification.status !== 'confirmed' && (
            <Alert role={undefined} className="mb-5 flex items-start gap-2">
              <Icon name="info" />
              <p className="font-semibold text-foreground">
                {p.catalog.verification.status === 'conflicting'
                  ? 'Conflicting facts — check both sources below before acting.'
                  : 'Unconfirmed facts — check official sources before acting.'}
              </p>
            </Alert>
          )}
          <p className="mb-5 text-[16px] text-[#4b5d6a]">{p.summary}</p>
          <CatalogGeography opportunity={p} />
          {p.catalog && (
            <MatchDetails
              options={p.catalogSummary?.studyOptions}
              match={match}
              catalog={p.catalog}
            />
          )}
          {p.catalog?.kind === 'opportunity' && <RoundDetails rounds={p.catalog.rounds} />}
          {p.catalog && (p.catalog.degreePrograms?.length || p.catalog.eligibleFields?.length) ? (
            <section className={sectionClass}>
              <h3>
                {p.type === 'scholarship'
                  ? 'Degree Programs covered'
                  : 'Degree Programs using this admission process'}
              </h3>
              {p.catalog.eligibleFields && (
                <p>Eligible fields: {p.catalog.eligibleFields.join(', ')}</p>
              )}
              {!p.catalog.degreePrograms?.length && <p>Eligible field, no course verified.</p>}
              <p>
                {p.type === 'scholarship'
                  ? 'Other courses may also qualify.'
                  : 'Other courses may use this process.'}
              </p>
              {p.catalog.degreePrograms?.map((id) => (
                <ProgramDetails
                  key={id}
                  id={id}
                  scholarship={p.type === 'scholarship'}
                  onNavigate={onCalendar}
                />
              ))}
            </section>
          ) : null}
          {p.catalog?.admissions && p.catalog.admissions.length > 0 && (
            <section className={sectionClass}>
              <h3>Admission Opportunities</h3>
              <RelatedLinks records={p.catalog.admissions} onNavigate={onCalendar} />
              <p>These are the listed processes, not a complete list of University admissions.</p>
            </section>
          )}
          {p.catalog?.kind === 'opportunity' && p.type === 'scholarship' && (
            <section className={sectionClass}>
              <h3>Eligible Universities</h3>
              {p.catalog.eligibleUniversities?.length ? (
                <RelatedLinks records={p.catalog.eligibleUniversities} onNavigate={onCalendar} />
              ) : (
                <p>
                  Eligible Universities are not listed. This does not rule out other Universities.
                </p>
              )}
              {Boolean(p.catalog.eligibleUniversities?.length) &&
                !p.catalog.eligibleUniversitiesComplete && (
                  <p>
                    This University list may be incomplete; other Universities are not ruled out.
                  </p>
                )}
              {Boolean(p.catalog.relatedAdmissions?.length) && (
                <>
                  <h3>Related Admission Opportunities</h3>
                  <RelatedLinks records={p.catalog.relatedAdmissions!} onNavigate={onCalendar} />
                  <p>
                    These links do not rule out other admission processes. Check the official
                    scholarship conditions.
                  </p>
                </>
              )}
            </section>
          )}
          {rankings(p).length > 0 && (
            <div className="my-3 grid gap-2">
              {rankings(p).map((r) => (
                <Alert role={undefined} key={r.key} className={infoClass}>
                  <Icon name="school" />
                  <p>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#9a3717] underline underline-offset-[3px]"
                    >
                      {r.label} {r.year}
                    </a>{' '}
                    · <strong>{r.rank}</strong>
                  </p>
                </Alert>
              ))}
              <p className="text-[13px] text-muted-foreground">
                {'Rankings do not determine eligibility or admission chances.'}
              </p>
            </div>
          )}
          {standaloneUniversity ? (
            !p.catalog?.admissions?.length && (
              <p className="my-5 text-muted-foreground">
                No admissions are listed yet. This does not mean admissions are closed.
              </p>
            )
          ) : (
            <div className="my-5 grid grid-cols-2 gap-[18px] rounded-xl bg-[#f7f3ee] p-[18px] [&_small]:mb-[5px] [&_small]:block [&_small]:text-[13px] [&_small]:text-muted-foreground [&_strong]:text-[15px] [&_strong]:leading-[1.5] [@media(width<=540px)]:gap-4 [@media(width<=540px)]:p-4">
              <div>
                <small>{'Degree level'}</small>
                <strong>
                  {degreeText(p)}
                  {p.studyType ? ' · ' + p.studyType : ''}
                </strong>
              </div>
              <div>
                <small>{'Application dates'}</small>
                <strong>{'Check official dates'}</strong>
              </div>
              {p.catalogSummary?.kind !== 'admission' && (
                <div className="col-span-full">
                  <small>
                    {p.type === 'university' ? 'Fees & study support' : 'Funding coverage'}
                  </small>
                  <strong>{p.funding}</strong>
                </div>
              )}
            </div>
          )}
          {reasons.length > 0 && (
            <Alert
              role={undefined}
              className={cn(infoClass, 'mt-[17px] border-[#d9cbbd] bg-[#f4eee7] text-[#5d5149]')}
            >
              <Icon name="check" />
              <p>
                {reasons.join(' · ')}.{' '}
                {'These match your preferences; they do not confirm eligibility.'}
              </p>
            </Alert>
          )}
          {!standaloneUniversity && (
            <section className={sectionClass}>
              <h3>
                {p.type === 'university'
                  ? 'What to know before choosing'
                  : 'Important points to check'}
              </h3>
              <ul className="list-disc pl-[22px] text-[15px] text-muted-foreground [&>li]:my-[9px]">
                {p.requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          )}
          <section className={sectionClass}>
            <h3>{'Start with the right source'}</h3>
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={'Official website'}
              className="flex items-center justify-between gap-[15px] rounded-[10px] border border-[#b9a18c] bg-[#f7efe5] p-[15px] text-[15px] font-semibold text-[#594638] no-underline hover:border-[#977c65] hover:bg-[#eee1d2]"
            >
              <span>
                {'Open '}
                {standaloneUniversity
                  ? 'university website'
                  : p.type === 'university'
                    ? 'official program information'
                    : 'official program website'}
                <small className="mt-[5px] block text-[13px] font-normal text-muted-foreground">
                  {new URL(p.url).hostname} · {'Opens in a new tab'}
                </small>
              </span>
              <Icon name="external" />
            </a>
            <p className="mt-[10px] text-[13px]!">
              {p.verifiedAt && !p.catalog
                ? 'Reviewed ' +
                  new Intl.DateTimeFormat('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }).format(new Date(p.verifiedAt + 'T12:00:00')) +
                  '. '
                : ''}
              {standaloneUniversity
                ? 'Check the university website for study information.'
                : 'Check the latest announcements and deadlines for your chosen route.'}
            </p>
          </section>

          {p.catalog && (
            <section className={sectionClass}>
              <h3>Evidence and Providers</h3>
              {!standaloneUniversity && (
                <VerificationSources value={p.catalog.verification} label="Opportunity" />
              )}
              <ul className="grid gap-4 mt-4">
                {p.catalog.providers.map((provider, index) => (
                  <li key={provider.id}>
                    <h4 className="font-semibold">{provider.name}</h4>
                    {!standaloneUniversity && (
                      <p className="text-sm text-muted-foreground">
                        {index === 0 ? 'Primary Provider' : 'Additional Provider'}
                      </p>
                    )}
                    {provider.logoPath && (
                      <Logo
                        opportunity={{
                          logoPath: provider.logoPath,
                          logoLabel: provider.name,
                          logoDark: undefined,
                        }}
                      />
                    )}
                    {provider.countryName && (
                      <p className="text-sm text-muted-foreground">
                        Provider country: {provider.countryName}
                      </p>
                    )}
                    {!standaloneUniversity && provider.description && (
                      <p className="text-sm text-muted-foreground">{provider.description}</p>
                    )}
                    <a
                      href={provider.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Provider website"
                      className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
                    >
                      Provider website<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <VerificationSources value={provider.verification} label={provider.name} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {p.type === 'scholarship' && (
            <section className={sectionClass}>
              <h3>{'View scholarship dates'}</h3>
              <p>
                {p.catalog
                  ? 'Check the Calendar for listed dates and your personal targets. A missing date does not mean applications are closed.'
                  : 'Confirmed official dates, 2026 references, and your personal targets are available in the calendar.'}
              </p>
              <Link
                to="/calendar"
                search={{ opportunity: id }}
                onClick={onCalendar}
                className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-[9px] border border-[#baaa9e] bg-[#fffdfa] px-4 py-[10px] text-[14px] font-semibold text-[#5d5149] no-underline shadow-control hover:bg-[#f4eee7]"
              >
                <Icon name="calendar" />
                {'Open scholarship calendar'}
              </Link>
            </section>
          )}
          {p.note && (
            <Alert
              role={undefined}
              className={cn(infoClass, 'mt-[18px] border-[#edd1b0] bg-[#fff3e4] text-[#795235]')}
            >
              <Icon name="info" />
              <p>{p.note}</p>
            </Alert>
          )}
        </>
      )}
    </CatalogModal>
  );
}
function ProgramDetails({
  id,
  scholarship,
  onNavigate,
}: {
  id: string;
  scholarship: boolean;
  onNavigate?: () => void;
}) {
  const query = useQuery(programQuery(id));
  if (query.isError)
    return (
      <p role="alert">
        Could not load this course.{' '}
        <Button variant="outline" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </p>
    );
  const program = query.data;
  if (!program) return <output className="block">Loading course…</output>;
  return (
    <section
      aria-label={program.name}
      className="grid gap-1 border-t py-4 text-[15px] wrap-anywhere"
    >
      <h4 className="text-base font-bold">{program.name}</h4>
      <p>
        {degreeText({ levels: [program.level] })} · {program.subjects.join(', ')}
      </p>
      {program.teachingLanguageLocations ? (
        <TeachingLanguages locations={program.teachingLanguageLocations} />
      ) : (
        <p>
          Teaching languages:{' '}
          {program.teachingLanguages?.join(', ') ?? program.teachingLanguage ?? 'Unknown'}
        </p>
      )}
      {program.teachingLanguageAssumption && (
        <p>Assumption: {program.teachingLanguageAssumption}</p>
      )}
      <p>Study locations: {countryNames(program.studyLocations)}</p>
      <RelatedLinks records={program.universities} onNavigate={onNavigate} />
      {scholarship &&
        (program.admissions.length ? (
          <>
            <h5 className="font-semibold">How to apply for admission</h5>
            <RelatedLinks records={program.admissions} onNavigate={onNavigate} />
            <p>Other admission processes may apply.</p>
          </>
        ) : (
          <p>No admission process is listed. Check with the University.</p>
        ))}
      {!scholarship && program.scholarships.length > 0 && (
        <>
          <h5 className="font-semibold">Scholarships for this course</h5>
          <RelatedLinks records={program.scholarships} onNavigate={onNavigate} />
          <p>Other scholarships may also cover this course.</p>
        </>
      )}
      <VerificationSources value={program.verification} label={program.name} />
    </section>
  );
}
export function RoundDetails({
  rounds,
  calendar = false,
}: {
  rounds?: ApplicationRound[];
  calendar?: boolean;
}) {
  if (!rounds?.length)
    return (
      <p className="my-4 text-muted-foreground">
        No upcoming Application Round is listed. This does not mean applications are closed.
      </p>
    );
  return (
    <section className={sectionClass}>
      <h3>Application Rounds</h3>
      {rounds.map((round) => (
        <section
          key={round.id}
          aria-label={round.name}
          className="grid gap-1 border-t py-4 text-[15px] wrap-anywhere"
        >
          <h4 className="mb-1 text-base font-bold">{round.name}</h4>
          <ApplicationDates record={round} />
          {!calendar && (
            <>
              {round.eligibility && (
                <p>
                  <strong>Eligibility:</strong> {round.eligibility}
                </p>
              )}
              {round.funding && (
                <p>
                  <strong>Funding:</strong> {round.funding}
                </p>
              )}
              {Boolean(round.documents?.length) && (
                <p>
                  <strong>Documents:</strong> {round.documents?.join(', ')}
                </p>
              )}
              {round.selectionProcess && (
                <p>
                  <strong>Selection process:</strong> {round.selectionProcess}
                </p>
              )}
              {round.officialExistenceSources.map((url, index) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 text-sm text-primary underline underline-offset-4"
                >
                  Official announcement {index + 1} · {new URL(url).hostname}
                </a>
              ))}
            </>
          )}
          <VerificationSources value={round.verification} label="Round facts" />
          {round.routes?.map((route) => (
            <section key={route.id} aria-label={route.name} className="mt-4">
              <h5 className="mb-1 font-bold">{route.name} route</h5>
              {!calendar && route.requirements && (
                <p>
                  <strong>Requirements:</strong> {route.requirements}
                </p>
              )}
              <ApplicationDates record={route} />
              <VerificationSources value={route.verification} label="Route facts" />
            </section>
          ))}
        </section>
      ))}
    </section>
  );
}

function RelatedLinks({
  records,
  onNavigate,
}: {
  records: { id: string; name: string }[];
  onNavigate?: () => void;
}) {
  return (
    <ul>
      {records.map((record) => (
        <li key={record.id}>
          <Link
            to="/explore"
            search={catalogSearch.parse({ detail: record.id })}
            onClick={onNavigate}
            className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
          >
            {record.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function ComparisonDetail({
  ids,
  matches,
  finalFocus,
}: {
  ids: string[];
  matches: Map<string, StudyMatch>;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const query = useQuery(comparisonQuery(ids));
  const list = query.isError ? undefined : query.data;
  const rows: [string, (p: PublicOpportunity) => string][] = [
    ['QS rank', (p) => (p.qsRank ? `${p.qsYear} · ${p.qsRank}` : 'Not listed')],
    ...(list?.some((p) => p.theRank)
      ? [
          [
            'THE rank',
            (p: PublicOpportunity) => (p.theRank ? `${p.theYear} · ${p.theRank}` : 'Not listed'),
          ] as [string, (p: PublicOpportunity) => string],
        ]
      : []),
    [
      'Type',
      (p) =>
        p.catalogSummary?.kind === 'admission'
          ? 'Admission Opportunity'
          : p.catalog?.kind === 'provider'
            ? 'University · institution profile'
            : p.type === 'university'
              ? 'University · admissions information'
              : 'Scholarship · funding program',
    ],
    [
      'Destination',
      (p) =>
        p.catalogSummary?.kind === 'university'
          ? 'Not an Opportunity'
          : p.catalogSummary
            ? countryNames(p.catalogSummary.destinations) +
              (p.catalogSummary.destinationsComplete ? '' : ' (list may be incomplete)')
            : p.country,
    ],
    ['Degree level', (p) => degreeText(p) + (p.studyType ? ' · ' + p.studyType : '')],
    ['Funding', (p) => p.funding || 'Not listed'],
    [
      'What to check',
      (p) =>
        p.catalog?.kind === 'provider'
          ? p.catalog.admissions?.length
            ? 'See listed admission processes.'
            : 'No admissions are listed yet.'
          : p.requirements[0]!,
    ],
    [
      'Schedule',
      (p) =>
        p.catalog?.kind === 'provider'
          ? p.catalog.admissions?.length
            ? 'Check each admission process.'
            : 'No admissions are listed yet.'
          : p.catalog?.rounds?.length
            ? 'See Application Rounds in details.'
            : p.catalog
              ? 'No upcoming Application Round is listed.'
              : 'Depends on the official program and application route',
    ],
    [
      'Your preferences',
      (p) =>
        preferenceReasons(p, goals.data?.profile ?? emptyProfile).join(' · ') ||
        'No matching preferences yet',
    ],
  ];
  return (
    <CatalogModal
      wide
      finalFocus={finalFocus}
      title={'More informed choices.'}
      description={`Compare ${ids.length} opportunities, then save your choices for a closer look.`}
      footer={
        <>
          <DialogClose render={<Button variant="outline" />}>{'Review again'}</DialogClose>
          {list && (
            <ComparisonSave
              targets={list.map((p) => ({ opportunityId: p.id, kind: p.catalogSummary!.kind }))}
            />
          )}
        </>
      }
    >
      {!list ? (
        <QueryFeedback error={query.isError} retry={() => void query.refetch()} />
      ) : (
        <>
          <p className="mb-[10px] hidden text-[13px] text-muted-foreground [@media(width<=760px)]:block">
            {'Swipe the table sideways to see each choice.'}
          </p>
          <ScrollArea.Root>
            <ScrollArea.Viewport
              render={(props) => (
                <section
                  {...props}
                  className="overflow-x-auto rounded-xl border border-border"
                  style={{ ...props.style, overflow: 'auto' }}
                />
              )}
              aria-label={'Comparison table, scroll horizontally to see every choice'}
            >
              <table className="w-full min-w-[560px] border-collapse text-[14px] [&_th]:bg-muted [&_th]:font-bold [&_th]:first:w-[140px] [&_th]:first:min-w-[110px] [&_td]:min-w-[175px] [&_td]:bg-white [&_th:not(:first-child)]:min-w-[175px] [&_th]:border-r [&_th]:border-b [&_th]:border-border [&_th]:p-[14px] [&_th]:text-left [&_th]:align-top [&_td]:border-r [&_td]:border-b [&_td]:border-border [&_td]:p-[14px] [&_td]:align-top">
                <caption className="sr-only">{'Comparison of your selected opportunities'}</caption>
                <thead>
                  <tr>
                    <th scope="col">{'Aspect'}</th>
                    {list.map((p) => (
                      <th scope="col" key={p.id}>
                        <div className="mb-[10px]">
                          <Logo opportunity={p} />
                        </div>
                        <h3 className="leading-[1.25] font-bold tracking-[-.015em]">{p.name}</h3>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, read]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {list.map((p) => (
                        <td key={p.id}>{read(p)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Match and assumptions</th>
                    {list.map((p) => {
                      const match = matches.get(p.id);
                      return (
                        <td key={p.id}>
                          {match ? (
                            <>
                              <strong>{match.label}</strong>
                              <StudyTerms option={match} />
                              <MatchAssumptions match={match} />
                            </>
                          ) : p.catalogSummary?.studyOptions ? (
                            'No Study Option matches the current filters.'
                          ) : (
                            <>
                              <p>No assessed Study Option.</p>
                              <TeachingLanguages
                                locations={p.catalogSummary?.teachingLanguageLocations}
                                university={p.catalogSummary?.kind === 'university'}
                              />
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th scope="row">{'Source'}</th>
                    {list.map((p) => (
                      <td key={p.id}>
                        <a
                          className="text-[#9a3717] underline underline-offset-[3px]"
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {'Official website'}
                          <span className="sr-only">
                            {' '}
                            {p.name} {'(new tab)'}
                          </span>
                        </a>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </ScrollArea.Viewport>
          </ScrollArea.Root>
          <Alert role={undefined} className={infoClass}>
            <Icon name="compass" />
            <p>
              {
                'Scholarship and university admission applications may be separate. Consider the degree level, funding coverage, and requirements when making your plan.'
              }
            </p>
          </Alert>
        </>
      )}
    </CatalogModal>
  );
}
