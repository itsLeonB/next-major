import { Alert } from '../../components/ui/alert';
import { useEffect, useRef, useState, type ReactNode, type MouseEvent } from 'react';
import { Link, useRouter } from '@tanstack/react-router';
import { useQuery, useQueryErrorResetBoundary } from '@tanstack/react-query';
import { Button, buttonVariants } from '../../components/ui/button';
import { Dialog, DialogTrigger, DialogClose } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { Footer } from '../../components/footer';
import { cn } from '../../lib/utils';
import { useStudent } from '../auth/auth-provider';
import { catalogSearch } from '../catalog/source';
import { discover } from '../catalog/discovery';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { plansQuery, progressQuery } from '../plans/plans.queries';
import { preparationProgress, levelInfo } from '../plans/preparation';
import { ProgressDialog } from '../plans/progress-dialog';
import { goalsQuery } from './goals.queries';
import {
  emptyProfile,
  nextStep,
  profileComplete,
  degreeName,
  type Profile,
  type JourneyPlan,
} from './goals';
import { stepCopy } from './home-copy';
import type { MascotPose } from './mascot';
import { Mascot } from './mascot-view';
import { countryName, fieldName } from './goals-pages';
import { PassportContent } from '../plans/passport-content';
import { NextStepLink } from './next-step-link';
import { CountriesDialog } from '../catalog/countries-dialog';

const countryArtwork = Object.fromEntries(
  Object.keys(import.meta.glob('/assets/countries/*')).map((path) => [
    path.split('/').pop()!.split('.')[0],
    path,
  ]),
);
const scenes: Record<MascotPose, string> = {
  wave: 'account',
  search: 'explore',
  study: 'plans',
  plan: 'plans',
  celebrate: 'account',
  rest: 'account',
};
export function HomePage() {
  const { sessionId, ready } = useStudent();
  const data = discover(catalogSearch.parse({}));
  if (!ready) return <output className="block">{'Loading account…'}</output>;
  return (
    <>
      {sessionId ? (
        <PrivateHome key={sessionId} sessionId={sessionId} catalog={data} />
      ) : (
        <HomeContent profile={emptyProfile} plans={[]} progress={levelInfo(0)} catalog={data} />
      )}
    </>
  );
}
export function HomeLoading() {
  return (
    <section aria-busy="true" aria-label={'Loading your journey'}>
      <p>{'Loading your journey…'}</p>
    </section>
  );
}
export function HomeError() {
  const router = useRouter();
  const boundary = useQueryErrorResetBoundary();
  useEffect(() => boundary.reset(), [boundary]);
  return (
    <section role="alert">
      <h1 className="mb-3 text-2xl font-bold">{'Could not load your journey.'}</h1>
      <p>{'Check your connection and try again. Your saved Planner has not changed.'}</p>
      <Button className="mt-4" variant="outline" onClick={() => void router.invalidate()}>
        {'Try again'}
      </Button>
    </section>
  );
}
type CatalogData = ReturnType<typeof discover>;
function PrivateHome({ sessionId, catalog }: { sessionId: string; catalog: CatalogData }) {
  const goals = useQuery(goalsQuery(sessionId));
  const plans = useQuery(plansQuery(sessionId));
  const progress = useQuery(progressQuery(sessionId));
  if (goals.isError || plans.isError || progress.isError)
    return (
      <div role="alert">
        <p>{'Could not load your journey. Your saved data has not changed.'}</p>
        <Button
          variant="outline"
          onClick={() => {
            void goals.refetch();
            void plans.refetch();
            void progress.refetch();
          }}
        >
          {'Try again'}
        </Button>
      </div>
    );
  if (!goals.data || !plans.data || !progress.data)
    return <output className="block">{'Loading your journey…'}</output>;
  return (
    <HomeContent
      profile={goals.data.profile}
      plans={plans.data}
      progress={progress.data}
      sessionId={sessionId}
      catalog={catalog}
    />
  );
}
function HomeContent({
  profile,
  plans,
  progress,
  sessionId,
  catalog,
}: {
  profile: Profile;
  plans: JourneyPlan[];
  progress: ReturnType<typeof levelInfo>;
  sessionId?: string;
  catalog: CatalogData;
}) {
  const router = useRouter();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const current = new Date();
    const midnight = new Date(current);
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => setNow(new Date()), midnight.getTime() - current.getTime());
    return () => clearTimeout(timer);
  }, [now]);
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const next = nextStep(profile, plans, today);
  const copy = stepCopy(
    next.kind,
    next.plan?.source.name ?? '',
    next.plan ? preparationProgress(next.plan.checks, next.plan.state).completed : 0,
  );
  const fresh = next.kind === 'profile';
  const active = plans.filter((plan) => !plan.archived);
  const selected = next.plan;
  const milestones = [
    profileComplete(profile),
    Boolean(selected?.checks.eligibility),
    Boolean(selected && preparationProgress(selected.checks, selected.state).ready),
    selected?.state === 'submitted',
  ];
  const allMilestones = [
    profileComplete(profile),
    active.some((plan) => plan.checks.eligibility),
    active.some((plan) => preparationProgress(plan.checks, plan.state).ready),
    active.some((plan) => plan.state === 'submitted'),
  ];
  const steps = [
    'Set your direction',
    'Choose opportunities',
    'Prepare applications',
    'Record submission',
  ];
  const descriptions = [
    'Discover your study goals',
    'Review official requirements',
    'Take it one task at a time',
    'Celebrate your progress',
  ];
  const firstName = profile.name.split(' ')[0];
  const [greeting, setGreeting] = useState<'hello' | 'after' | null>(null);
  const [greetKey, setGreetKey] = useState(0);
  const [pose, setPose] = useState<MascotPose | null>(null);
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const destinationFocus = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const greet = (event: MouseEvent<HTMLButtonElement>) => {
    if (timer.current) clearTimeout(timer.current);
    const companion = event.currentTarget.parentElement!;
    companion.classList.remove('is-reacting');
    void companion.offsetWidth;
    companion.classList.add('is-reacting');
    setGreeting('hello');
    setGreetKey((key) => key + 1);
    timer.current = setTimeout(() => setGreeting('after'), 2800);
  };
  const nextLink = (children: ReactNode, className?: string) => (
    <NextStepLink next={next} className={className}>
      {children}
    </NextStepLink>
  );
  const agenda = active
    .filter((plan) => plan.state !== 'submitted' && plan.targetDate)
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!))
    .slice(0, 3);
  return (
    <div className="[&_h2]:leading-[1.25] [&_h2]:tracking-[-.025em] [&_h3]:leading-[1.25] [&_h3]:tracking-[-.015em]">
      <div className="my-[2px] mb-[18px] text-[15px] [@media(width<=540px)]:mb-[14px] font-semibold text-muted-foreground">
        <p>{firstName ? `Welcome, ${firstName}.` : 'Your next chapter starts here.'}</p>
      </div>
      {profileComplete(profile) && (
        <div className="mb-4 flex items-center gap-[10px] rounded-xl border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] px-4 py-[10px] text-[14px] shadow-card backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:backdrop-blur-[6px] [@media(width<=760px)]:backdrop-saturate-100 [@media(width<=540px)]:flex-wrap [@media(width<=540px)]:gap-2 [&>.icon]:text-[#5d5149]">
          <Icon name="compass" />
          <p className="min-w-0 flex-1 [@media(width<=540px)]:basis-[calc(100%-35px)]">
            <strong>
              {degreeName(profile.degree)} · {fieldName(profile.field)}
            </strong>
            <span className="text-muted-foreground">
              {' '}
              ·{' '}
              {profile.countries.length
                ? profile.countries.map((id) => countryName(id)).join(', ')
                : 'Open to all destinations'}
            </span>
          </p>
          <Link
            to="/profile"
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'shrink-0 rounded-[10px] px-4 [@media(width<=540px)]:ml-7',
            )}
          >
            {'Edit goals'}
          </Link>
        </div>
      )}
      <section
        aria-labelledby="heroTitle"
        className="catalog-header home-hero relative isolate grid min-h-[260px] grid-cols-[minmax(0,1.2fr)_minmax(280px,1fr)] overflow-hidden rounded-[22px] border border-white bg-[#ffefe1c7] shadow-[0_10px_28px_#5f412b13,inset_0_1px_0_#fff] [@media(width<=1000px)]:min-h-0 [@media(width<=1000px)]:grid-cols-1"
      >
        <img
          src="/assets/journey-hero-v14.webp"
          width="1800"
          height="600"
          alt=""
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 -z-10 size-full object-cover object-center [@media(width<=540px)]:object-[82%_bottom] [@media(width<=540px)]:opacity-30"
        />
        <div className="relative min-w-0 self-center px-[26px] py-7 [@media(width<=1000px)]:px-6 [@media(width<=1000px)]:pt-[23px] [@media(width<=1000px)]:pb-2 [@media(width<=540px)]:px-5 [@media(width<=540px)]:pt-5 [@media(width<=360px)]:px-4 [@media(width<=360px)]:pt-[18px]">
          {!fresh && <p className="text-[14px] font-bold text-[#75503a]">{'Your next step'}</p>}
          <h1
            id="heroTitle"
            className="mt-[6px] mb-[15px] max-w-[620px] text-[clamp(2rem,3.6vw,2.875rem)] leading-[1.13] font-bold tracking-[-.035em] [@media(width<=540px)]:mb-[10px] [@media(width<=540px)]:text-[24px] [@media(width<=540px)]:leading-[1.2] [@media(width<=360px)]:text-[22px]"
          >
            {fresh ? (
              <>
                {'Dream big.'}
                <br />
                {'Start with '}
                <em className="not-italic text-[#9a3717]">{'one small step.'}</em>
              </>
            ) : (
              copy.title
            )}
          </h1>
          <p className="max-w-[560px] text-[16px] leading-[1.7] text-[#5a493b] [@media(width<=540px)]:text-[15px] [@media(width<=540px)]:leading-[1.55]">
            {copy.description}
          </p>
          {fresh && (
            <Link
              to="/explore"
              search={catalogSearch.parse({})}
              className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-transparent p-[10px] text-[14px] leading-[1.4] font-[650] text-muted-foreground underline underline-offset-3"
            >
              {'Explore first'}
            </Link>
          )}
        </div>
        <div className="relative flex items-center justify-center py-[22px] pr-6 [@media(width<=1000px)]:justify-start [@media(width<=1000px)]:px-6 [@media(width<=1000px)]:pt-0 [@media(width<=1000px)]:pb-5 [@media(width<=540px)]:px-5 [@media(width<=540px)]:pb-4 [@media(width<=360px)]:px-4">
          <div
            className={cn(
              'majo-companion grid w-full max-w-[440px] grid-cols-[minmax(0,1fr)_clamp(80px,10vw,142px)] items-center gap-3 [@media(width<=1000px)]:max-w-[480px] [@media(width<=1000px)]:grid-cols-[minmax(0,1fr)_92px] [@media(width<=540px)]:grid-cols-[minmax(0,1fr)_72px] [@media(width<=540px)]:gap-[10px] [@media(width<=360px)]:grid-cols-[minmax(0,1fr)_62px]',
              greeting === 'hello' && 'is-reacting',
            )}
          >
            <div className="home-bubble motion-element relative rounded-[17px] border border-white bg-[#fffdfaf2] p-3 text-left shadow-[0_5px_16px_#613e2617,inset_0_1px_0_#fff] [@media(width<=540px)]:p-[10px]">
              <span className="mb-[2px] block text-[12px] leading-[1.4] font-[750] text-[#9a3717]">
                Majo
              </span>
              <output
                id="heroMessage"

                aria-live="polite"
                aria-atomic="true"
                className="block text-[14px] leading-[1.45] [@media(width<=540px)]:text-[13px]"
              >
                {greeting === 'hello'
                  ? 'You’ve got this. I’m right here.'
                  : greeting === 'after'
                    ? 'Even a small step counts.'
                    : next.kind === 'submitted'
                      ? 'I’m proud of your next step!'
                      : fresh
                        ? 'I’m Majo. Let’s find your next step.'
                        : 'One step at a time. I’m with you.'}
              </output>
              {nextLink(
                <>
                  <span className="[&_.icon]:size-[18px] [@media(width<=540px)]:hidden">
                    <Icon name={fresh ? 'compass' : next.kind === 'submitted' ? 'flag' : 'book'} />
                  </span>
                  {copy.button}
                </>,
                cn(
                  buttonVariants(),
                  'mt-[10px] min-h-11 w-full justify-center px-[10px] py-[9px] text-center whitespace-normal [@media(width<=540px)]:px-2 [@media(width<=540px)]:text-[13px]',
                ),
              )}
            </div>
            <button
              type="button"
              className="mascot-button block rounded-3xl"
              aria-label={'Say hello to Majo'}
              aria-describedby="heroMessage"
              onClick={greet}
            >
              <span
                key={greetKey}
                className="home-mascot motion-element block origin-[50%_85%] motion-safe:animate-[majo-greeting_3.2s_ease-in-out_1_both]"
              >
                <img
                  src={`/assets/majo-v12/${scenes[greeting === 'hello' ? 'celebrate' : (pose ?? copy.pose)]}.webp`}
                  alt=""
                  width="220"
                  height="220"
                  className="aspect-square h-auto w-full object-contain"
                />
              </span>
            </button>
          </div>
        </div>
      </section>
      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3 [@media(width<=540px)]:items-start">
        <div>
          <h2 className="text-[18px] font-bold">
            {selected ? 'Steps for your chosen opportunity' : 'Your path toward your dream'}
          </h2>
          {selected && (
            <p className="mt-[5px] text-[13px] text-muted-foreground">{selected.source.name}</p>
          )}
        </div>
        <small className="text-[13px] text-muted-foreground">{`${milestones.filter(Boolean).length} of 4 stages completed`}</small>
      </div>
      <div
        className="grid grid-cols-4 gap-[10px] [@media(width<=1000px)]:grid-cols-2"
        aria-label={'Four journey stages'}
      >
        {steps.map((label, index) => {
          const current = index === milestones.indexOf(false);
          const className = cn(
            'flex min-w-0 items-start gap-[10px] rounded-[18px] border border-white bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] px-[13px] py-[17px] text-left shadow-card backdrop-blur-[10px] backdrop-saturate-[104%] transition-[background-color,border-color] duration-140 [@media(width<=540px)]:backdrop-blur-[6px] [@media(width<=540px)]:backdrop-saturate-100 [@media(width<=540px)]:flex-col [@media(width<=540px)]:gap-[7px] [@media(width<=540px)]:p-[14px] hover:border-[#c58e66]',
            current && 'border-[#c58c65] bg-[#ffeddce6] bg-none',
          );
          const children = (
            <>
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full bg-[#eef0e9] text-[13px] font-bold text-[#526350]',
                  current && 'bg-primary text-white',
                  milestones[index] && 'bg-[#eee2d5] text-[#5d5149] [&>.icon]:size-4',
                )}
              >
                {milestones[index] ? <Icon name="check" /> : index + 1}
              </span>
              <span className="min-w-0 wrap-anywhere">
                <strong className="mt-1 block text-[14px] leading-[1.35] [@media(width<=540px)]:mt-0">
                  {label}
                </strong>
                <small className="mt-[5px] block text-[13px] leading-[1.45] text-muted-foreground">
                  {milestones[index] ? 'Stage completed' : descriptions[index]}
                </small>
              </span>
            </>
          );
          return index === 0 ? (
            <Link
              key={label}
              to="/profile"
              className={className}
              aria-current={current ? 'step' : undefined}
            >
              {children}
            </Link>
          ) : index === 1 ? (
            <Link
              key={label}
              to="/explore"
              search={catalogSearch.parse({})}
              className={className}
              aria-current={current ? 'step' : undefined}
            >
              {children}
            </Link>
          ) : selected ? (
            <Link
              key={label}
              to="/plans/$planId"
              params={{ planId: selected.id }}
              className={className}
              aria-current={current ? 'step' : undefined}
            >
              {children}
            </Link>
          ) : (
            <Link
              key={label}
              to="/plans"
              search={{
                status:
                  index === 3 && active.some((plan) => plan.state === 'submitted')
                    ? 'submitted'
                    : 'preparing',
              }}
              className={className}
              aria-current={current ? 'step' : undefined}
            >
              {children}
            </Link>
          );
        })}
      </div>
      <div className="mt-7 grid grid-cols-[minmax(0,1.8fr)_minmax(250px,1fr)] items-start gap-6 [@media(width<=1000px)]:gap-[18px] [@media(width<=1000px)]:grid-cols-1">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-bold [@media(width<=540px)]:text-[19px]">
                {'Find your destination'}
              </h2>
              <p className="mt-[5px] text-[14px] text-muted-foreground">
                {'Browse scholarships and universities by country.'}
              </p>
            </div>
            <button
              ref={destinationFocus}
              onClick={() => setDestinationsOpen(true)}
              className="inline-flex min-h-11 items-center py-2 text-[14px] font-[650] text-[#9b3515]"
            >
              {'Explore all destinations'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-[14px] [@media(width<=540px)]:gap-3">
            {['japan', 'canada', 'china', 'indonesia'].map((id) => {
              const country = catalog.countries.find((country) => country.id === id);
              return (
                country && (
                  <Link
                    key={id}
                    to="/explore"
                    search={catalogSearch.parse({ country: id })}
                    className="min-w-0 overflow-hidden rounded-[18px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] shadow-card backdrop-blur-[10px] backdrop-saturate-[104%] hover:border-[#789780]"
                  >
                    <img
                      src={countryArtwork[id]}
                      alt={country.alt}
                      loading="lazy"
                      width="600"
                      height="400"
                      className="aspect-[16/9] h-auto w-full object-cover object-[center_42%]"
                    />
                    <div className="flex items-center justify-between gap-2 px-4 py-[14px]">
                      <div className="min-w-0">
                        <h3 className="text-[16px] font-bold [@media(width<=540px)]:text-[15px]">
                          {country.name}
                        </h3>
                        <p className="mt-1 text-[13px] text-muted-foreground">{`${country.count} opportunities to explore`}</p>
                      </div>
                      <span className="text-[#5d5149] [&_.icon]:size-[18px] [@media(width<=540px)]:hidden">
                        <Icon name="compass" />
                      </span>
                    </div>
                  </Link>
                )
              );
            })}
          </div>
        </section>
        <section
          aria-label={'Journey passport'}
          className="rounded-[18px] border border-white/[.94] bg-[#ffefdfde] bg-[linear-gradient(130deg,#ffffffc4,transparent_80%)] p-[22px] shadow-card backdrop-blur-[10px] backdrop-saturate-[104%]"
        >
          <div className="flex items-center gap-[10px]">
            <span className="grid h-[42px] w-9 shrink-0 place-items-center rounded-[7px] bg-[#ece1d1] text-[#5d5149]">
              <Icon name="passport" />
            </span>
            <div>
              <h2 className="text-[18px] font-bold">{'Your journey passport'}</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {progress.current.name} · Level {progress.level + 1}
              </p>
            </div>
          </div>
          <div className="mt-[22px] mb-[9px] flex justify-between gap-2 text-[13px]">
            <strong>{`${progress.xp} XP earned`}</strong>
            <span>{progress.next ? `${progress.next.xp} XP` : 'Highest level'}</span>
          </div>
          <progress
            aria-label={'Level progress'}
            value={progress.percent}

            max={100}
            className="preparation-progress h-[7px] overflow-hidden rounded bg-[#e7ddd2]"
          ></progress>
          <div className="my-5 flex justify-between gap-[10px] [@media(width<=760px)]:max-w-[300px]">
            {(['compass', 'book', 'document', 'flag'] as const).map((icon, i) => (
              <span
                key={icon}
                title={steps[i] + (allMilestones[i] ? ': completed' : ': not yet completed')}
                className={cn(
                  'grid size-[42px] place-items-center rounded-full border border-dashed border-[#a9b5a6] bg-[#f5f7f1] text-[#6b7d66]',
                  allMilestones[i] &&
                    'border-2 border-solid border-[#c6b5a4] bg-[#f4eee7] text-[#5d5149]',
                )}
              >
                <Icon name={icon} />
              </span>
            ))}
          </div>
          <p className="text-[14px] text-muted-foreground">
            {'Real preparation fills your passport. There’s no streak to maintain.'}
          </p>
          <div className="[&>button]:border-0 [&>button]:px-0 [&>button]:py-2 [&>button]:leading-[1.55] [&>button]:text-[#9b3515]">
            {sessionId ? (
              <ProgressDialog
                sessionId={sessionId}
                trigger={'View achievements'}
                footer={<MascotGallery selected={pose} onSelect={setPose} />}
              />
            ) : (
              <PublicPassport gallery={<MascotGallery selected={pose} onSelect={setPose} />} />
            )}
          </div>
        </section>
      </div>
      {agenda.length > 0 && (
        <section className="mt-6 rounded-[18px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] p-[22px] shadow-card backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:backdrop-blur-[6px] [@media(width<=760px)]:backdrop-saturate-100 [@media(width<=540px)]:p-[18px]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 [@media(width<=540px)]:items-start">
            <div>
              <h2 className="text-[20px] font-bold [@media(width<=540px)]:text-[19px]">
                {'Your upcoming targets'}
              </h2>
              <p className="mt-[5px] text-[14px] text-muted-foreground">
                {'Personal targets you set for yourself.'}
              </p>
            </div>
            <Link
              to="/plans"
              className="inline-flex min-h-11 items-center py-2 text-[14px] font-[650] text-[#9b3515]"
            >
              {'All plans'}
            </Link>
          </div>
          {agenda.map((plan) => {
            const date = new Date(plan.targetDate + 'T12:00:00');
            const overdue = plan.targetDate! < today;
            return (
              <div
                key={plan.id}
                className="flex items-center gap-[14px] border-b border-border py-[15px] last:border-0 [@media(width<=540px)]:flex-wrap [@media(width<=540px)]:gap-[10px]"
              >
                <div className="w-[46px] shrink-0 rounded-lg bg-[#fff0e5] px-[2px] py-[5px] text-center text-[13px] text-[#9b3515]">
                  <strong className="block text-[20px]">{date.getDate()}</strong>
                  {new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date)}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[16px] font-bold">{plan.source.name}</h3>
                  <p
                    className={cn(
                      'mt-[3px] text-[14px] text-muted-foreground',
                      overdue && 'text-[#a13c26]',
                    )}
                  >
                    {overdue
                      ? 'Target passed · Take a moment to reschedule'
                      : `${preparationProgress(plan.checks, plan.state).completed} of 5 preparation tasks complete`}
                  </p>
                </div>
                <Link
                  to="/plans/$planId"
                  params={{ planId: plan.id }}
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'rounded-[10px] px-4 [@media(width<=540px)]:ml-14',
                  )}
                >
                  {overdue ? 'Review target' : 'Continue'}
                </Link>
              </div>
            );
          })}
        </section>
      )}
      <Dialog open={destinationsOpen} onOpenChange={setDestinationsOpen}>
        {destinationsOpen && (
          <CountriesDialog
            countries={catalog.countries}
            finalFocus={destinationFocus}
            onSelect={(id) => {
              setDestinationsOpen(false);
              void router.navigate({
                to: '/explore',
                search: catalogSearch.parse({ country: id }),
              });
            }}
          />
        )}
      </Dialog>
      <Footer guideClassName="px-4 py-[10px]" />
    </div>
  );
}
function PublicPassport({ gallery }: { gallery: ReactNode }) {
  const focus = useRef<HTMLButtonElement>(null);
  return (
    <Dialog>
      <DialogTrigger
        render={
          <button
            ref={focus}
            aria-label="View achievements"
            className="inline-flex min-h-11 items-center gap-[7px] py-2 text-[14px] leading-[1.55] font-[650] text-[#9b3515] hover:underline"
          />
        }
      >
        {'View achievements'}
      </DialogTrigger>
      <CatalogModal
        className="inset-0 m-auto h-fit translate-x-0 translate-y-0"
        finalFocus={focus}
        title={'Your journey passport.'}
        description={'Small reminders that you’re moving forward.'}
        footer={
          <>
            {gallery}
            <DialogClose render={<Button />}>{'Continue my journey'}</DialogClose>
          </>
        }
      >
        <PassportContent />
      </CatalogModal>
    </Dialog>
  );
}
function MascotGallery({
  selected,
  onSelect,
}: {
  selected: MascotPose | null;
  onSelect: (pose: MascotPose) => void;
}) {
  const focus = useRef<HTMLButtonElement>(null);
  const [announcement, setAnnouncement] = useState('');
  const [replay, setReplay] = useState(0);
  const labels = {
    wave: 'Welcome',
    search: 'Explore',
    study: 'Study',
    plan: 'Plan',
    celebrate: 'Celebrate',
    rest: 'Rest',
  };
  return (
    <Dialog>
      <DialogTrigger render={<Button ref={focus} variant="outline" />}>
        {'Meet Majo’s expressions'}
      </DialogTrigger>
      <CatalogModal
        className="inset-0 m-auto h-fit translate-x-0 translate-y-0"
        finalFocus={focus}
        title={'Many expressions, one companion.'}
        description={'Majo follows your journey. Choose an expression to say hello.'}
        footer={
          <>
            <DialogClose
              render={<Link to="/settings" className={buttonVariants({ variant: 'outline' })} />}
            >
              {'Animation settings'}
            </DialogClose>
            <DialogClose render={<Button />}>{'See you, Majo'}</DialogClose>
          </>
        }
      >
        <ToggleGroup
          value={selected ? [selected] : []}
          onValueChange={(values) => {
            if (values[0]) onSelect(values[0] as MascotPose);
          }}
          aria-label={'Majo expressions'}
          className="grid w-full grid-cols-3 gap-3 rounded-none border-0 bg-none p-0 shadow-none [@media(width<=540px)]:gap-2"
        >
          {(Object.keys(labels) as MascotPose[]).map((pose) => (
            <ToggleGroupItem
              value={pose}
              key={pose}
              className="pose-button block h-auto min-w-0 shrink whitespace-normal text-[14px] leading-[1.55] font-normal aria-pressed:font-normal aria-pressed:text-muted-foreground aria-pressed:shadow-none motion-safe:aria-pressed:animate-none! [@media(360px<width<=480px)]:px-[6px] [@media(width<=360px)]:px-[6px] rounded-[10px] border border-border bg-[#fafaf6] p-3 text-center text-[14px] text-muted-foreground hover:border-primary hover:bg-[#fff2e7] aria-pressed:border-primary aria-pressed:bg-[#fff2e7] [@media(width<=540px)]:px-[6px] [@media(width<=540px)]:py-[10px]"
              onClick={() => {
                onSelect(pose);
                setReplay((value) => value + 1);
                setAnnouncement('Majo changed expression.');
              }}
            >
              <span className="mx-auto mb-[6px] block w-20 max-w-full">
                <Mascot key={selected === pose ? replay : pose} pose={pose} />
              </span>
              <span>{labels[pose]}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <output className="block sr-only">{announcement}</output>
        <Alert
          role={undefined}
          className="mt-5 flex items-start gap-[10px] rounded-[10px] border border-[#d8e0e4] bg-[#f0f4f6] px-4 py-[14px] text-[14px] text-[#435c6a] [&>.icon]:mt-[2px] [&>.icon]:size-[19px]"
        >
          <Icon name="heart" />
          <p>
            {
              'Majo is here to keep you company; interactions do not award XP. You can reduce animation anytime in Settings.'
            }
          </p>
        </Alert>
      </CatalogModal>
    </Dialog>
  );
}
