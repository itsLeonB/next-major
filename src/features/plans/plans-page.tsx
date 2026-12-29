import { useMotion } from '../../lib/motion';
import { BackToTop } from '../../components/back-to-top';
import { Empty } from '../../components/ui/empty';
import { Alert } from '../../components/ui/alert';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useRouter, useNavigate, useLocation } from '@tanstack/react-router';
import { useStudent } from '../auth/auth-provider';
import { LoginDialog } from '../auth/login-dialog';
import { Button, buttonVariants } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../../components/ui/card';
import { Dialog, DialogClose } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { degreeText } from '../catalog/catalog-display';
import { animateListMove } from '../../lib/list-motion';
import { usePlanAccount } from './use-plan-account';
import { plansQuery, planQuery } from './plans.queries';
import { PlanCatalogTarget } from './plan-catalog-target';
import { PlanPreparation, PreparationBar, type Plan } from './plan-preparation';
import { CHECK_TEXT } from './preparation-copy';
import { RewardFeedback } from './reward-feedback';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { PlanArchive, RestorePlan, SubmissionBanner } from './plan-lifecycle';
import { displayPlanDate, localDay } from './lifecycle';
import { TasksSection } from '../tasks/tasks-section';
import { PrivateOpportunityDialog } from '../private-opportunities/private-opportunity-dialog';
import { EssayOutline, PlanDownload } from './plan-download-controls';
import { DownloadFeedback } from '../downloads/download-feedback';
import { Footer } from '../../components/footer';
import { PlansHeader } from './plans-header';
import { Route as PlansRoute } from '../../routes/plans';

export function PlansError() {
  const router = useRouter();
  return (
    <section role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">{'Could not load plans.'}</h1>
      <p>{'Check your connection and try again.'}</p>
      <Button variant="outline" onClick={() => void router.invalidate()}>
        {'Try again'}
      </Button>
    </section>
  );
}
export function PlansPage({ selectedPlanId }: { selectedPlanId?: string }) {
  const { sessionId, ready } = useStudent();
  return (
    <section
      className={
        sessionId ? 'saved-plans [@media(width<=540px)]:[&>.catalog-header]:items-start' : undefined
      }
    >
      {!sessionId && (
        <header>
          <h1 className="text-3xl font-bold">{'My plans'}</h1>
          <p className="mt-[7px] text-muted-foreground">
            {'Keep your choices together, then prepare your next step.'}
          </p>
        </header>
      )}
      {!ready ? (
        <output className="block">{'Loading account…'}</output>
      ) : sessionId ? (
        <SavedPlans key={sessionId} sessionId={sessionId} selectedPlanId={selectedPlanId} />
      ) : (
        <>
          <p>{'Sign in to see your saved plans.'}</p>
          <LoginDialog trigger={<Button className="self-start" />}>{'Sign in'}</LoginDialog>
        </>
      )}
      <Footer guideClassName={sessionId ? 'px-4 py-[10px]' : undefined} />
    </section>
  );
}
function SavedPlans({ sessionId, selectedPlanId }: { sessionId: string; selectedPlanId?: string }) {
  const motion = useMotion();
  const search = PlansRoute.useSearch();
  const { status } = search;
  const navigate = useNavigate();
  const savedFeedback = useLocation({ select: (location) => location.state.planSave });
  const privateSaved = useLocation({
    select: (location) => location.state.privateOpportunitySaved,
  });
  const [feedback, setFeedback] = useState(
    savedFeedback?.sessionId === sessionId ? savedFeedback : undefined,
  );
  const [previousFeedback, setPreviousFeedback] = useState(savedFeedback);
  if (previousFeedback !== savedFeedback) {
    setPreviousFeedback(savedFeedback);
    if (savedFeedback)
      setFeedback(savedFeedback.sessionId === sessionId ? savedFeedback : undefined);
  }
  useEffect(() => {
    if (savedFeedback) {
      void navigate({
        to: '.',
        search,
        replace: true,
        resetScroll: false,
        state: (previous) => ({ ...previous, planSave: undefined }),
      });
    }
  }, [savedFeedback, sessionId, navigate, search]);
  const { account } = usePlanAccount();
  const query = useQuery(plansQuery(sessionId));
  const focusReturn = useRef<HTMLElement>(null);
  const [filter, setFilter] = useState(status ?? 'all');
  const [previousStatus, setPreviousStatus] = useState(status);
  if (previousStatus !== status) {
    setPreviousStatus(status);
    setFilter(status ?? 'all');
  }
  // A pending Restore callback can outlive its card and the filter it captured.
  const activeFilter = useRef(filter);
  useLayoutEffect(() => {
    activeFilter.current = filter;
  }, [filter]);
  const [announcement, setAnnouncement] = useState('');
  const grid = useRef<HTMLDivElement>(null);
  const restoredPlan = useRef<string | null>(null);
  useLayoutEffect(() => {
    const id = restoredPlan.current;
    if (!id) return;
    restoredPlan.current = null;
    if (document.activeElement === document.body)
      grid.current
        ?.querySelector<HTMLElement>(`[data-plan="${id}"] a[data-plan-open]`)
        ?.focus({ preventScroll: true });
  }, [filter, query.data]);
  const previousRows = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const current = new Map<string, DOMRect>();
    const animations: Animation[] = [];
    for (const card of grid.current?.querySelectorAll<HTMLElement>('[data-plan]') ?? []) {
      const rect = card.getBoundingClientRect();
      const old = previousRows.current.get(card.dataset.plan!);
      current.set(card.dataset.plan!, rect);
      if (
        motion === 'off' ||
        matchMedia('(prefers-reduced-motion:reduce)').matches ||
        rect.bottom < 0 ||
        rect.top > innerHeight + 120
      )
        continue;
      const timing = { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' };
      if (!old)
        animations.push(
          card.animate(
            [
              { opacity: 0.65, transform: 'translateY(6px)' },
              { opacity: 1, transform: 'none' },
            ],
            timing,
          ),
        );
      else {
        const movement = animateListMove(card, old, rect);
        if (movement) animations.push(movement);
      }
    }
    previousRows.current = current;
    return () => animations.forEach((animation) => animation.cancel());
  }, [query.data, filter, motion]);
  const visible =
    query.data?.filter((plan) =>
      filter === 'archived'
        ? plan.archived
        : !plan.archived &&
          (filter === 'all' ||
            (filter === 'submitted' ? plan.state === 'submitted' : plan.state !== 'submitted')),
    ) ?? [];
  if (query.isPending)
    return (
      <output className="block">
        {'Loading plans…'}
        <Skeleton className="h-48" />
      </output>
    );
  if (query.isError && !query.data)
    return (
      <div role="alert">
        <p>{'Could not load plans. Check your connection and try again.'}</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          {'Try again'}
        </Button>
      </div>
    );
  return (
    <>
      <PlansHeader sessionId={sessionId} plans={query.data ?? []} />
      {privateSaved === sessionId && (
        <output className="block">{'Your personal opportunity is saved.'}</output>
      )}
      {feedback && (
        <RewardFeedback
          message={`${feedback.count} choices added to your plans`}
          gained={feedback.gained}
        />
      )}
      {query.isError && <p role="alert">{'Could not refresh. Showing the last confirmed data.'}</p>}
      <ToggleGroup
        aria-label={'Plan status'}
        value={[filter]}
        onValueChange={(values) => {
          const value = values[0];
          if (
            value === 'all' ||
            value === 'preparing' ||
            value === 'submitted' ||
            value === 'archived'
          ) {
            setFilter(value);
            setAnnouncement('Plan status updated.');
          }
        }}
        className="my-[18px] max-w-full flex-nowrap overflow-x-auto [scrollbar-width:thin]"
      >
        {[
          ['all', 'All'],
          ['preparing', 'Preparation'],
          ['submitted', 'Submitted'],
          ['archived', 'Archive'],
        ].map(([value, label]) => (
          <ToggleGroupItem
            key={value}
            value={value}
            data-plan-filter={value}
            className="motion-element data-pressed:animate-selection"
          >
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <output className="block sr-only">{announcement}</output>
      {filter !== 'all' && !visible.length ? (
        <Empty className="motion-element rounded-[14px] border border-dashed border-[#d2c3b6] bg-[#fcfaf7] px-6 py-8 text-center motion-safe:animate-reveal">
          <img
            src="/assets/discovery/majo-plan.svg"
            alt="Majo"
            width="100"
            height="92"
            className="mx-auto mb-3"
          />
          <h2 className="mb-[10px] text-[22px] font-bold">
            {filter === 'archived'
              ? 'Your archive is empty.'
              : filter === 'submitted'
                ? 'This chapter has not started yet.'
                : 'Save an opportunity. Start a plan.'}
          </h2>
          <p className="text-muted-foreground">
            {filter === 'archived'
              ? 'Archived choices keep their notes and progress.'
              : filter === 'submitted'
                ? 'After submitting through the official portal, record it in the relevant plan.'
                : 'Find a scholarship or university, then save it.'}
          </p>
          {filter === 'submitted' && (
            <Button
              variant="outline"
              className="mt-[18px]"
              onClick={() => {
                setFilter('preparing');
                requestAnimationFrame(() =>
                  document.querySelector<HTMLElement>('[data-plan-filter="preparing"]')?.focus(),
                );
              }}
            >
              {'View preparation'}
            </Button>
          )}
          {filter !== 'submitted' && (
            <Link to="/explore" className={cn(buttonVariants(), 'mt-[18px]')}>
              {'Explore opportunities'}
            </Link>
          )}
        </Empty>
      ) : !visible.length ? (
        <>
          <p>{'No saved plans yet.'}</p>
          <Empty className="flex flex-col items-center rounded-[14px] border border-dashed border-[#d2c3b6] bg-[#fcfaf7] px-6 py-8 text-center">
            <img
              src="/assets/discovery/majo-plan.svg"
              alt="Majo"
              width="100"
              height="92"
              className="mb-3"
            />
            <h2 className="mb-[10px] text-[22px] font-bold">
              {'Save an opportunity. Start a plan.'}
            </h2>
            <p className="mb-[18px] max-w-[500px] text-muted-foreground">
              {
                'Find a scholarship or university, then save it. Majo will help you prepare your next step.'
              }
            </p>
            <Link to="/explore" className="underline">
              {'Explore opportunities'}
            </Link>
          </Empty>
        </>
      ) : (
        <div ref={grid} className="grid grid-cols-2 gap-4 [@media(width<=760px)]:grid-cols-1">
          {visible.map((plan) => (
            <PlanCard
              key={plan.id}
              owner={account}
              plan={plan}
              filter={filter}
              onRestored={() => {
                if (activeFilter.current === 'archived') {
                  restoredPlan.current = plan.id;
                  setFilter('all');
                }
                setAnnouncement('Plan restored with its progress.');
              }}
            />
          ))}
        </div>
      )}
      {visible.length > 0 && filter !== 'archived' && (
        <div className="mt-5 flex flex-wrap items-center gap-[14px] rounded-xl border border-[#ddcec0] bg-[#f4eee7] px-5 py-[18px] [@media(width<=540px)]:items-start [@media(width<=540px)]:p-4 [&>.icon]:size-[26px] [&>.icon]:text-[#5d5149]">
          <Icon name="book" />
          <p className="min-w-40 flex-1 text-[14px] text-muted-foreground">
            <strong className="mb-[3px] block text-foreground">
              {'Need a starting point for your essay?'}
            </strong>
            {'Use an outline to connect your experiences, study choices, and goals.'}
          </p>
          <EssayOutline />
        </div>
      )}
      <TasksSection sessionId={sessionId} />
      <BackToTop className="end-[max(18px,env(safe-area-inset-right,0px))] bottom-[18px] z-[34] size-[46px] border-[#dec4b2] bg-[#fffdfb] bg-none text-[#9b3515] shadow-[0_5px_18px_#5032242b] [@media(width<=760px)]:end-[max(12px,env(safe-area-inset-right,0px))] print:hidden" />
      <p className="mt-6 flex items-start gap-2 text-[13px] text-muted-foreground [&>.icon]:mt-[2px] [&>.icon]:size-[17px]">
        <Icon name="info" />
        {
          'This plan supports your preparation. Submit documents and application forms through the provider’s official portal.'
        }
      </p>
      {selectedPlanId && (
        <Dialog
          open
          onOpenChange={(isOpen) => {
            if (!isOpen)
              void navigate({ to: '/plans', search }).then(() => {
                const link = Array.from(
                  document.querySelectorAll<HTMLAnchorElement>('a[href]'),
                ).find((link) => new URL(link.href).pathname === '/plans/' + selectedPlanId);
                if (
                  document.activeElement === document.body ||
                  document.activeElement?.id === 'main'
                )
                  (
                    link ??
                    document.querySelector<HTMLElement>('[data-plan-filter][aria-pressed="true"]')
                  )?.focus({ preventScroll: true });
              });
          }}
        >
          <PlanRecord
            key={selectedPlanId}
            sessionId={sessionId}
            planId={selectedPlanId}
            finalFocus={focusReturn}
            onArchived={() => {
              setAnnouncement('Plan archived. All notes are kept.');
              // The index route replaces the entire grid. Do not focus the outgoing filter.
              void navigate({ to: '/plans', search }).then(() => {
                if (
                  document.activeElement === document.body ||
                  document.activeElement?.id === 'main'
                )
                  document
                    .querySelector<HTMLElement>(`[data-plan-filter="${filter}"]`)
                    ?.focus({ preventScroll: true });
              });
            }}
          />
        </Dialog>
      )}
    </>
  );
}
function PlanCard({
  plan,
  filter,
  onRestored,
  owner,
}: {
  owner: React.RefObject<string | null>;
  plan: Plan;
  filter: 'all' | 'preparing' | 'submitted' | 'archived';
  onRestored: () => void;
}) {
  const next =
    plan.state === 'submitted'
      ? 'Check your email and the official portal for updates.'
      : plan.progress.next
        ? CHECK_TEXT[plan.progress.next][0]
        : plan.targetDate
          ? 'Review your documents and submit through the official portal.'
          : 'Set a personal target for your application.';
  const overdue =
    plan.targetDate &&
    plan.targetDate < localDay(Intl.DateTimeFormat().resolvedOptions().timeZone) &&
    plan.state !== 'submitted';
  return (
    <Card data-plan={plan.id} as="article" className="min-w-0 p-[22px] [@media(width<=540px)]:p-5">
      <CardHeader>
        <div className="mb-4 flex min-w-0 items-center justify-between gap-3">
          <div className="flex h-11 w-[82px] shrink-0 items-center rounded-lg bg-white p-[7px]">
            {plan.isPrivate ? (
              <span
                aria-label={plan.source.name}
                className="grid h-11 w-[68px] place-items-center rounded-lg border border-[#dce3e9] bg-[#edf2f4] font-bold text-[#35516a]"
              >
                {plan.source.name
                  .split(/\s+/)
                  .filter((word) => !['the', 'of', 'and'].includes(word.toLowerCase()))
                  .map((word) => word[0])
                  .slice(0, 3)
                  .join('')
                  .toUpperCase()}
              </span>
            ) : (
              <img
                src={plan.logoPath}
                alt=""
                className="max-h-11 max-w-[82px] object-contain object-left"
              />
            )}
          </div>
          <Badge
            className={cn(
              'max-w-[65%] text-right whitespace-normal text-[#5d5149] [overflow-wrap:anywhere]',
              plan.archived
                ? 'bg-[#f2eeea]'
                : plan.state !== 'submitted' &&
                    plan.progress.completed > 0 &&
                    'bg-[#fff0e5] text-[#9b3515]',
            )}
          >
            {plan.archived
              ? 'Archived'
              : plan.state === 'submitted'
                ? 'Submission recorded'
                : plan.progress.completed
                  ? 'In preparation'
                  : 'Saved choices'}
          </Badge>
        </div>
        <CardTitle className="mb-[6px] px-0 [overflow-wrap:anywhere]">
          <Link
            className="flex min-h-11 items-center"
            to="/plans/$planId"
            params={{ planId: plan.id }}
            search={{ status: filter }}
          >
            {plan.source.name}
          </Link>
        </CardTitle>
        {plan.isPrivate && (
          <Badge className="mb-[10px] self-start bg-[#edf1e7] text-[#4c633d]">
            {'Added by you'}
          </Badge>
        )}
        <CardDescription className="mt-0 mb-[18px] px-0 text-[14px] [overflow-wrap:anywhere]">
          {plan.country['en']} ·{' '}
          {plan.kind === 'admission'
            ? 'Admission'
            : plan.source.type === 'university'
              ? 'University'
              : 'Scholarship'}{' '}
          · {degreeText(plan.source)}
        </CardDescription>
      </CardHeader>
      {plan.unavailable && (
        <p className="mb-4 text-[14px] text-muted-foreground">
          {'No longer in the Catalog. Last details and your plan remain saved.'}
        </p>
      )}
      <CardContent className="px-0">
        <div className="mb-2 flex flex-wrap justify-between gap-2 text-[14px]">
          <span>{'Preparation'}</span>
          <strong>
            {plan.progress.completed}/5 {'complete'}
          </strong>
        </div>
        <PreparationBar
          completed={plan.progress.completed}
          label={'Preparation for ' + plan.source.name}
        />
      </CardContent>
      <div className="flex flex-1 items-start gap-2 pt-3 pb-4 text-[14px] text-muted-foreground [overflow-wrap:anywhere]">
        <span className="mt-[2px] text-[#5d5149] [&_.icon]:size-[18px]">
          <Icon name={plan.state === 'submitted' ? 'mail' : 'sprout'} />
        </span>
        <span>{next}</span>
      </div>
      <CardFooter className="gap-3 border-[#e4dcd3] bg-transparent px-0 pt-4 pb-0">
        <span
          className={cn(
            'flex max-w-full flex-[1_1_140px] items-start gap-[6px] text-[14px] text-muted-foreground [&_.icon]:mt-[2px] [&_.icon]:size-[17px]',
            overdue && 'text-[#b84b23]',
          )}
        >
          <Icon name="calendar" />
          {plan.state === 'submitted'
            ? 'Submitted ' + displayPlanDate(plan.submittedAt)
            : plan.targetDate
              ? (overdue ? 'Overdue target: ' : 'Target: ') + displayPlanDate(plan.targetDate)
              : 'Personal target not set'}
        </span>
        {plan.archived ? (
          <RestorePlan owner={owner} plan={plan} onRestored={onRestored} />
        ) : (
          <Link
            data-plan-open
            to="/plans/$planId"
            params={{ planId: plan.id }}
            search={{ status: filter }}
            aria-label={'Open plan'}
            className={cn(buttonVariants(), 'rounded-[10px] max-[760px]:px-4')}
          >
            {plan.state === 'submitted' ? 'View plan' : 'Continue'}
          </Link>
        )}
      </CardFooter>
    </Card>
  );
}
export function PlanPage({ planId }: { planId: string }) {
  return <PlansPage selectedPlanId={planId} />;
}
function PlanRecord({
  sessionId,
  planId,
  finalFocus,
  onArchived,
}: {
  sessionId: string;
  planId: string;
  finalFocus: React.RefObject<HTMLElement | null>;
  onArchived: () => void;
}) {
  const { account } = usePlanAccount();
  const query = useQuery(planQuery(sessionId, planId));
  const plan = query.data;
  const [downloadMessage, setDownloadMessage] = useState('');
  return (
    <CatalogModal
      feedback={downloadMessage && <DownloadFeedback message={downloadMessage} inDialog />}
      wide
      finalFocus={finalFocus}
      title={plan?.source.name ?? 'Loading plan…'}
      description={
        plan ? `${plan.country['en']} · Changes are saved after server confirmation.` : ''
      }
      footer={
        <>
          {plan && !plan.archived && (
            <PlanArchive owner={account} plan={plan} onArchived={onArchived} />
          )}
          <DialogClose render={<Button variant="outline" />}>{'Done for now'}</DialogClose>
        </>
      }
    >
      {!plan ? (
        query.isError ? (
          <div role="alert">
            <p>{'Plan unavailable. Sign in to the correct account and try again.'}</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {'Try again'}
            </Button>
          </div>
        ) : (
          <output className="block">{'Loading plan…'}</output>
        )
      ) : (
        <>
          {query.isError && <p role="alert">{'Could not refresh. Your draft is still here.'}</p>}
          {plan.isPrivate && (
            <Alert
              role={undefined}
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#f4eee7] px-[15px] py-3 text-[14px] text-[#5d5149]"
            >
              <span>{'Added by you'}</span>
              <PrivateOpportunityDialog plan={plan} textTrigger />
            </Alert>
          )}
          {plan.unavailable && (
            <output className="block relative w-full mb-5 rounded-[10px] bg-[#f4eee7] px-[15px] py-3 text-[14px] text-[#5d5149]">
              {'No longer in the Catalog. Last details and your plan remain saved.'}
            </output>
          )}
          {plan.kind && (
            <PlanCatalogTarget
              key={plan.opportunityId + ':' + (plan.round?.id ?? '')}
              plan={plan}
            />
          )}
          <SubmissionBanner plan={plan} />
          {plan.archived ? (
            <>
              <RestorePlan plan={plan} onRestored={() => {}} />
              <PlanDownload planId={plan.id} onFeedback={setDownloadMessage} />
            </>
          ) : (
            <PlanPreparation plan={plan} onDownloadFeedback={setDownloadMessage}>
              <TasksSection key={sessionId + plan.id} sessionId={sessionId} planId={plan.id} />
            </PlanPreparation>
          )}
        </>
      )}
    </CatalogModal>
  );
}
