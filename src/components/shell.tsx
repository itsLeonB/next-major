import { useMotion } from '../lib/motion';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { profileComplete } from '../features/goals/goals';
import { goalsQuery } from '../features/goals/goals.queries';
import { plansQuery } from '../features/plans/plans.queries';
import { Badge } from './ui/badge';
import { Guide } from './guide';
import { Link, useLocation } from '@tanstack/react-router';
import { Icon } from './icon';
import { Button, buttonVariants } from './ui/button';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from './ui/dialog';
import { cn } from '../lib/utils';
import { LoginDialog } from '../features/auth/login-dialog';
import { AccountMenu, SavedPreferences } from '../features/goals/goals-pages';
import { useStudent } from '../features/auth/auth-provider';

function Brand({ mobile = false }: { mobile?: boolean }) {
  return (
    <Link
      to="/"
      className={cn(
        'brand flex min-h-11 items-center gap-2 text-[23px] leading-[1.55] font-[850] tracking-[-1px] text-foreground no-underline',
        mobile
          ? 'topbar-brand [@media(360px<width<=540px)]:text-[21px] [@media(width<=360px)]:text-[16.5px] [@media(width<=360px)]:gap-[5px] min-[761px]:hidden'
          : 'ml-[5px] [@media(width<=760px)]:hidden',
      )}
      aria-label={'NextMajor, home'}
    >
      <span className="brand-mark grid size-[39px] shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,#f97316,#c2410c)] [@media(360px<width<=540px)]:size-9 [@media(width<=760px)]:rounded-[11px] [@media(width<=360px)]:size-[30px]">
        <img
          src="/assets/brand.svg"
          alt=""
          width="35"
          height="35"
          className="[@media(360px<width<=540px)]:size-[33px] [@media(width<=360px)]:size-7"
        />
      </span>
      <span>
        Next<em className="not-italic text-[#e75310]">Major</em>
      </span>
    </Link>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { sessionId, ready } = useStudent();
  const plans = useQuery({ ...plansQuery(sessionId ?? ''), enabled: Boolean(sessionId && ready) });
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId && ready) });
  const activeCount = sessionId && ready ? plans.data?.filter((plan) => !plan.archived).length : 0;
  const pathname = useLocation({ select: (location) => location.pathname });
  const motion = useMotion();
  const main = useRef<HTMLElement>(null);
  const view = pathname.startsWith('/plans') ? '/plans' : pathname;
  const lastView = useRef(view);
  useLayoutEffect(() => {
    const changed = lastView.current !== view;
    lastView.current = view;
    if (!changed || motion === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches)
      return;
    const animation = main.current?.animate(
      [
        { opacity: 0.65, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' },
    );
    return () => animation?.cancel();
  }, [view, motion]);
  const navClass =
    'flex min-h-[46px] items-center gap-3 rounded-xl px-[13px] py-[11px] text-[15px] leading-[1.55] font-semibold text-muted-foreground no-underline aria-[current=page]:bg-[#b84218] aria-[current=page]:text-white [@media(width<=760px)]:h-full [@media(width<=760px)]:min-h-0 [@media(width<=760px)]:min-w-0 [@media(width<=760px)]:flex-col [@media(width<=760px)]:justify-center [@media(width<=760px)]:gap-[3px]  [@media(width<=760px)]:rounded-[20px] [@media(width<=760px)]:px-px [@media(width<=760px)]:py-[5px] [@media(width<=760px)]:text-[11px] [@media(width<=760px)]:leading-[1.4] [@media(width<=760px)]:aria-[current=page]:bg-[#ffeadb] [@media(width<=760px)]:aria-[current=page]:text-[#a43b16] [@media(width<=760px)]:[&>span:nth-child(2)]:leading-[1.2] [@media(width<=760px)]:aria-[current=page]:shadow-[inset_0_0_0_1px_#e2ad8b,0_2px_5px_#6e401e12]';
  const support = (
    <>
      <span>
        <Icon name="coffee" />
      </span>
      <span>Support</span>
    </>
  );
  return (
    <>
      <SavedPreferences />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-0 focus:z-50 focus:bg-white focus:p-3"
      >
        {'Skip to main content'}
      </a>
      <aside
        className="sidebar [@media(761px<=width<=1000px)]:px-[7px] [@media(761px<=width<=1000px)]:pb-[10px] [@media(761px<=width<=1000px)_and_(height>640px)]:pt-4 [@media(761px<=width<=1000px)_and_(height>640px)]:gap-6 [@media(761px<=width<=1000px)]:[&>.brand]:mx-auto [@media(761px<=width<=1000px)]:[&>.brand>span:last-child]:hidden [@media(761px<=width<=1000px)]:[&_.support-nav>span:last-child]:hidden [@media(761px<=width<=1000px)]:[&_.nav-item]:justify-center [@media(761px<=width<=1000px)]:[&_.nav-item]:px-3 [@media(761px<=width<=1000px)_and_(height>640px)]:[&_.nav-item]:min-h-12 [@media(761px<=width<=1000px)_and_(height>640px)]:[&_.nav-item]:py-3 [@media(761px<=width<=1000px)]:[&_.nav-item>span:nth-child(2)]:sr-only [@media(761px<=width<=1000px)]:[&_.sidebar-utility>span]:sr-only [@media(761px<=width<=1000px)]:[&_.sidebar-utility]:justify-center [@media(761px<=width<=1000px)]:[&_.sidebar-utility]:p-[10px] [@media(width>=761px)_and_(height<=640px)]:pt-3 [@media(width>=761px)_and_(height<=640px)]:pb-[10px] [@media(width>=761px)_and_(480px<height<=640px)]:gap-[14px] [@media(width>=761px)_and_(height<=640px)]:[&_.nav-list]:gap-[2px] [@media(width>=761px)_and_(height<=640px)]:[&_.nav-item]:min-h-11 [@media(width>=761px)_and_(height<=640px)]:[&_.nav-item]:py-[9px] [@media(width>=761px)_and_(height<=640px)]:[&_.sidebar-bottom]:pt-1 [@media(width>=761px)_and_(480px<height<=640px)]:[&_.sidebar-bottom]:gap-0 [@media(width>=761px)_and_(height<=640px)]:[&_.support-nav]:pt-[9px] [@media(width>=761px)_and_(height<=480px)]:gap-2 [@media(width>=761px)_and_(height<=480px)]:[&>.brand]:min-h-[39px] [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-bottom]:grid [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-bottom]:grid-cols-2 [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-bottom]:gap-1 [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-bottom_.nav-item]:justify-center [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-bottom_.nav-item]:p-[10px] [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-utility]:justify-center [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-utility]:p-[10px] [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-bottom_.nav-item>span:not(:first-child)]:sr-only [@media(width>=761px)_and_(height<=480px)]:[&_.sidebar-utility>span]:sr-only [@media(761px<=width<=1000px)]:[@media(height<=480px)]:[&_.sidebar-bottom]:grid-cols-[minmax(0,1fr)] fixed inset-y-3 left-3 z-40 flex w-[calc(var(--rail)-24px)] flex-col gap-7 rounded-[22px] border border-white bg-white/[.92] px-3 pt-5 pb-3 shadow-shell backdrop-blur-[18px] [@media(width<=760px)]:inset-x-[10px] [@media(width<=760px)]:top-auto [@media(width<=760px)]:bottom-[calc(10px+env(safe-area-inset-bottom,0px))] [@media(width<=760px)]:h-[72px] [@media(width<=760px)]:w-auto [@media(width<=760px)]:rounded-[26px] [@media(width<=760px)]:border-white/[.96] [@media(width<=760px)]:p-0 [@media(width<=760px)]:shadow-dock"
        aria-label={'Main navigation'}
      >
        <Brand />
        <nav
          className="nav-list flex flex-col gap-[5px] [@media(width<=760px)]:grid [@media(width<=760px)]:h-full [@media(width<=760px)]:grid-cols-[repeat(5,minmax(3.25rem,1fr))] [@media(width<=760px)]:gap-[3px] [@media(width<=760px)]:overflow-x-auto [@media(width<=760px)]:rounded-[inherit] [@media(width<=760px)]:p-[5px]"
          aria-label={'Main navigation'}
        >
          <Link
            to="/"
            className={cn('nav-item', navClass, pathname === '/' && 'active')}
            aria-label={'My journey'}
            aria-current={pathname === '/' ? 'page' : undefined}
          >
            <span>
              <Icon name="route" />
            </span>
            <span>
              <span className="[@media(width<=760px)]:hidden">{'Journey'}</span>
              <span className="min-[761px]:hidden">{'Journey'}</span>
            </span>
          </Link>
          <Link
            to="/explore"
            className={cn('nav-item', navClass, pathname === '/explore' && 'active')}
            aria-label={'Explore'}
            aria-current={pathname === '/explore' ? 'page' : undefined}
          >
            <span>
              <Icon name="compass" />
            </span>
            <span>{'Explore'}</span>
          </Link>
          <Link
            to="/calendar"
            className={cn('nav-item', navClass, pathname === '/calendar' && 'active')}
            aria-current={pathname === '/calendar' ? 'page' : undefined}
          >
            <span>
              <Icon name="calendar" />
            </span>
            <span>{'Calendar'}</span>
          </Link>
          <Link
            to="/plans"
            className={cn('nav-item relative group', navClass)}
            aria-current={view === '/plans' ? 'page' : undefined}
            aria-label={'Plans'}
            aria-describedby={activeCount ? 'active-plan-count' : undefined}
          >
            <span>
              <Icon name="folder" />
            </span>
            <span>{'Plans'}</span>
            {!!activeCount && (
              <Badge
                id="active-plan-count"
                className="absolute top-px left-[calc(50%+7px)] min-w-4 justify-center bg-[#ffe3cc] px-1 py-0 text-[11px] leading-[1.4] text-[#9b3515] group-aria-[current=page]:bg-[#fff0e4] group-aria-[current=page]:text-[#853415] min-[761px]:hidden"
              >
                {activeCount}
              </Badge>
            )}
          </Link>
          <Link
            to="/support"
            aria-current={pathname === '/support' ? 'page' : undefined}
            className={cn('nav-item mobile-support min-[761px]:hidden', navClass)}
          >
            {support}
          </Link>
        </nav>
        <nav
          className="sidebar-bottom mt-auto flex flex-col gap-[6px] border-t border-border pt-[14px] [@media(width<=760px)]:hidden"
          aria-label={'Support and guide'}
        >
          <Link
            to="/support"
            aria-current={pathname === '/support' ? 'page' : undefined}
            className={cn(
              'nav-item support-nav border border-[#e9cfbc] bg-[#fff8f0]',
              navClass,
              'text-[#5d5149] aria-[current=page]:border-[#c89574] aria-[current=page]:bg-[#ffeadb] aria-[current=page]:text-[#9b3515]',
            )}
          >
            {support}
            <span className="ml-auto [&_.icon]:size-[17px]">
              <Icon name="heart" />
            </span>
          </Link>
          <Guide
            trigger={
              <button className="sidebar-utility flex min-h-11 items-center gap-[10px] rounded-lg px-3 py-2 text-left text-[14px] text-muted-foreground [&_.icon]:size-[19px]">
                <Icon name="help" />
                <span>{'Guide'}</span>
              </button>
            }
          />
        </nav>
      </aside>
      <div className="workspace ml-[var(--rail)] [@media(width<=760px)]:ml-0">
        <header className="topbar [@media(height<=420px)]:relative [@media(height<=420px)]:top-auto sticky top-3 z-40 mt-3 mr-[var(--space)] ml-auto flex min-h-[60px] w-max max-w-[calc(100%-2*var(--space))] flex-wrap items-center gap-2 overflow-visible rounded-[22px] border border-white bg-[#fffdfa]/[.92] px-[9px] py-[7px] shadow-topbar backdrop-blur-[18px] backdrop-saturate-[115%] [@media(width<=760px)_and_(height>420px)]:top-[calc(8px+env(safe-area-inset-top,0px))] [@media(width<=760px)]:mx-[10px] [@media(width<=760px)]:mt-[calc(8px+env(safe-area-inset-top,0px))] [@media(width<=760px)]:w-auto [@media(width<=760px)]:max-w-none [@media(width<=760px)]:justify-between [@media(width<=760px)]:gap-[6px] [@media(360px<width<=760px)]:px-[10px] [@media(width<=360px)]:px-2 [@media(width<=360px)]:py-[6px]">
          <Brand mobile />
          <div className="topbar-right flex items-center gap-2 [@media(width<=760px)]:ml-auto [@media(width<=760px)]:min-w-0 [@media(width<=760px)]:flex-wrap [@media(width<=760px)]:justify-end [@media(width<=760px)]:gap-[6px]">
            {sessionId ? (
              <Link to="/plans" className={buttonVariants()}>
                {goals.data && profileComplete(goals.data.profile) ? 'Continue' : 'My plans'}
              </Link>
            ) : (
              <LoginDialog
                trigger={
                  <Button className="[@media(360px<width<=760px)]:px-3 [@media(width<=760px)]:py-[9px] [@media(width<=360px)]:px-2" />
                }
              >
                {'Get started'}
              </LoginDialog>
            )}
            <Dialog>
              <DialogTrigger render={<Button variant="profile" aria-label={'Account menu'} />}>
                <Icon name="user" />
              </DialogTrigger>
              <DialogContent showCloseButton={false}>
                <DialogHeader>
                  <DialogTitle>{'Settings'}</DialogTitle>
                  <DialogDescription>{'Display preferences'}</DialogDescription>
                </DialogHeader>
                <AccountMenu />
                <DialogClose render={<Button variant="outline" />}>{'Close'}</DialogClose>
              </DialogContent>
            </Dialog>
          </div>
        </header>
        <main
          ref={main}
          className="main mx-auto max-w-[1344px] px-[var(--space)] pt-2 pb-12 [@media(width<=760px)]:pt-[14px] [@media(width<=760px)]:pb-[calc(114px+env(safe-area-inset-bottom,0px))]"
          id="main"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </>
  );
}
