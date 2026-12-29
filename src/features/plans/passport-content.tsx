import { Alert } from '../../components/ui/alert';

import { Mascot } from '../goals/mascot-view';
import { Icon } from '../../components/icon';
import { buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import {
  emptyProfile,
  nextStep,
  profileComplete,
  type Profile,
  type JourneyPlan,
} from '../goals/goals';
import { stepCopy } from '../goals/home-copy';
import { NextStepLink } from '../goals/next-step-link';
import { preparationProgress, levelInfo } from './preparation';
import { CHECK_TEXT } from './preparation-copy';
import { localDay } from './lifecycle';

export function PassportContent({
  profile = emptyProfile,
  plans = [],
  progress = levelInfo(0),
}: {
  profile?: Profile;
  plans?: JourneyPlan[];
  progress?: ReturnType<typeof levelInfo>;
}) {
  const active = plans.filter((plan) => !plan.archived);
  const next = nextStep(profile, plans, localDay(Intl.DateTimeFormat().resolvedOptions().timeZone));
  const plan = next.kind === 'submitted' ? null : next.plan;
  const count = plan ? preparationProgress(plan.checks, plan.state).completed : 0;
  const pending = plan ? preparationProgress(plan.checks, plan.state).next : null;
  const copy = stepCopy(next.kind, plan?.source.name ?? '', count);
  return (
    <div className="[&_h3]:leading-[1.25] [&_h3]:tracking-[-.015em]">
      <section
        className="passport-mission mb-4 rounded-[14px] border border-[#e9cfbc] bg-[#fff8f0] p-[18px] [@media(width<=540px)]:p-[14px]"
        aria-labelledby="passportMissionTitle"
      >
        <div className="flex items-center gap-2 text-[13px] font-bold text-[#9a3717] [&>.icon]:size-[18px]">
          <Icon name="route" />
          <span>{'Your next preparation mission'}</span>
        </div>
        <h3 id="passportMissionTitle" className="mt-2 text-[18px] font-bold wrap-anywhere">
          {plan?.source.name ??
            (next.kind === 'profile' ? 'Dream big. Start with one step.' : copy.title)}
        </h3>
        <p className="mt-[7px] text-[14px] text-muted-foreground">
          {plan && next.kind !== 'overdue' && pending ? CHECK_TEXT[pending][0] : copy.description}
        </p>
        {plan && (
          <>
            <div className="mt-[15px] mb-[7px] flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
              <span>{'Your self-recorded checklist'}</span>
              <strong>{count}/5</strong>
            </div>
            <div
              role="progressbar"
              aria-label={'Preparation checklist'}
              aria-valuenow={count}
              aria-valuemin={0}
              aria-valuemax={5}
              className="h-[7px] overflow-hidden rounded bg-[#e7ddd2]"
            >
              <span
                className="motion-element block h-full rounded bg-primary transition-[width] duration-220 ease-nextmajor"
                style={{ width: count * 20 + '%' }}
              />
            </div>
          </>
        )}
        <NextStepLink
          next={next}
          close
          className={cn(
            buttonVariants(),
            'mt-[10px] px-[10px] py-[9px] [@media(width<=760px)]:px-[10px] [@media(width<=540px)]:w-full [@media(width<=540px)]:px-2 [@media(width<=540px)]:text-[13px]',
          )}
        >
          {copy.button}
        </NextStepLink>
        <p className="mt-2 text-[12px] text-muted-foreground">
          {'XP celebrates effort. This checklist is not verification of eligibility.'}
        </p>
      </section>
      <section className="passport-modal-hero mb-5 rounded-[14px] border border-[#ead5bf] bg-[#fff4e8] p-5 text-center">
        <div className="mx-auto w-[100px]">
          <Mascot pose={progress.level > 2 ? 'celebrate' : 'plan'} />
        </div>
        <h3 className="my-[6px] text-[22px] font-bold">{progress.current.name}</h3>
        <p className="text-[14px] text-muted-foreground">{`Level ${progress.level + 1} · ${progress.xp} XP from real progress`}</p>
        <div
          role="progressbar"
          aria-label={'Level progress'}
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mx-auto my-3 h-[7px] max-w-[340px] overflow-hidden rounded-[4px] bg-[#e7ddd2]"
        >
          <span
            className="motion-element block h-full rounded-[4px] bg-[#bd461b] transition-[width] duration-220 ease-nextmajor"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <p className="text-[14px] text-muted-foreground">
          {progress.next
            ? `${progress.next.xp - progress.xp} XP to ${progress.next.name}`
            : 'Highest level reached. Keep preparing your next step.'}
        </p>
      </section>
      <div className="grid grid-cols-2 gap-3 [@media(width<=540px)]:grid-cols-1">
        {[
          {
            icon: 'compass' as const,
            title: 'A clear direction',
            copy: 'Study goals that help guide your choices.',
            earned: profileComplete(profile),
          },
          {
            icon: 'book' as const,
            title: 'An informed choice',
            copy: 'You have reviewed the official requirements.',
            earned: active.some((plan) => plan.checks.eligibility),
          },
          {
            icon: 'document' as const,
            title: 'Thoughtful preparation',
            copy: 'Five preparation steps reviewed.',
            earned: active.some((plan) => preparationProgress(plan.checks, plan.state).ready),
          },
          {
            icon: 'flag' as const,
            title: 'A brave step',
            copy: 'Your application submission is recorded.',
            earned: active.some((plan) => plan.state === 'submitted'),
          },
        ].map((badge) => (
          <article
            key={badge.icon}
            className={cn(
              'rounded-xl border border-dashed border-[#bda997] bg-[#faf7f2] p-[17px] text-muted-foreground',
              badge.earned && 'border-solid border-[#bc9776] bg-[#fff0e0] text-[#554333]',
            )}
          >
            <span className="mb-[10px] block [&_.icon]:size-[25px]">
              <Icon name={badge.icon} />
            </span>
            <h3 className="font-bold">{badge.title}</h3>
            <p className="mt-[6px] text-[14px]">
              {badge.earned && 'Achieved · '}
              {badge.copy}
            </p>
          </article>
        ))}
      </div>
      <section className="mt-[22px]">
        <h3 className="mb-[10px] text-[17px] font-bold">{'Progress with purpose'}</h3>
        <dl className="flex flex-col">
          {[
            ['Set study goals', '30 XP'],
            ['Compare and save choices', '20 XP'],
            ['Review official requirements', '25 XP / opportunity'],
            ['Complete a document task', '10 XP / task'],
            ['Set a personal target', '15 XP / opportunity'],
            ['Record an application submission', '50 XP / opportunity'],
          ].map(([label, points]) => (
            <div
              key={label}
              className="flex justify-between gap-4 border-b border-border py-[13px] text-[14px]"
            >
              <dt>{label}</dt>
              <dd className="shrink-0 font-bold text-[#9a3717]">{points}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-[13px] text-[15px] text-muted-foreground">
          {
            'XP is awarded once for each achievement. Repeated clicks or unchecking a task do not add XP. Badges reflect your current readiness; XP records past achievements.'
          }
        </p>
      </section>
      <Alert
        role={undefined}
        className="mt-5 flex items-start gap-[10px] rounded-[10px] border border-[#ddcec0] bg-[#f4eee7] px-4 py-[14px] text-[14px] text-[#5d5149] [&>.icon]:mt-[2px] [&>.icon]:size-[19px]"
      >
        <Icon name="heart" />
        <p>
          {
            'There’s no streak to maintain. Every guide and tool remains available. XP celebrates preparation; it does not measure your chance of selection.'
          }
        </p>
      </Alert>
    </div>
  );
}
