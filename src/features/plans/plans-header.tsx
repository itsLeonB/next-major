import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';
import { Dialog, DialogTrigger, DialogClose } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { PrivateOpportunityDialog } from '../private-opportunities/private-opportunity-dialog';
import { PersonalCalendarDownload } from '../calendar/personal-calendar-download';
import { personalEventsQuery } from '../calendar/personal-events.queries';
import { personalDates } from '../calendar/private-calendar';
import { tasksQuery } from '../tasks/tasks.queries';
import { TaskEditor } from '../tasks/tasks-section';
import { usePlanAccount } from './use-plan-account';
import { ProgressDialog } from './progress-dialog';
import type { Plan } from './plan-preparation';

export function PlansHeader({ sessionId, plans }: { sessionId: string; plans: Plan[] }) {
  const tasks = useQuery(tasksQuery(sessionId)),
    events = useQuery(personalEventsQuery(sessionId));
  const active = plans.filter((plan) => !plan.archived);
  const dates = personalDates(plans, tasks.data ?? [], events.data ?? []);
  return (
    <PageHeader
      pose="plans"
      title={'My plans'}
      description={'Keep your choices together, then prepare your next step.'}
      context={[
        [
          active.length,
          'active plans',
          <ProgressDialog
            key="active-plans"
            sessionId={sessionId}
            label={`${active.length} active plans`}
            render={
              <button
                type="button"
                aria-label={`${active.length} active plans`}
                className="relative text-left after:absolute after:inset-x-0 after:-inset-y-[10px] after:content-['']"
              />
            }
            trigger={
              <>
                <strong className="text-[16px] font-[750] text-[#4c392d]">{active.length}</strong>{' '}
                {'active plans'}
              </>
            }
          />,
        ],
        [active.filter((plan) => plan.state !== 'submitted').length, 'in preparation'],
        [active.filter((plan) => plan.state === 'submitted').length, 'submissions recorded'],
      ]}
      actions={
        <div className="flex flex-wrap items-center gap-2 [@media(width<=540px)]:w-full [&>button]:max-w-full">
          <AddPlan sessionId={sessionId} />
          {dates.length > 0 && (
            <PersonalCalendarDownload
              filename={'NextMajor_Personal_Calendar.ics'}
              className="size-11 shrink-0 justify-center rounded-xl border border-[#baaa9e] bg-white/[.35] bg-[linear-gradient(135deg,#fffffffa,#ffffffc7)] p-[9px] text-[#5d5149] shadow-control hover:bg-white"
            >
              <Icon name="calendar" />
              <span className="sr-only">{'Download personal calendar'}</span>
            </PersonalCalendarDownload>
          )}
        </div>
      }
    />
  );
}
const choice =
  'flex h-auto min-w-0 w-full items-center justify-start gap-4 rounded-xl border border-border bg-white p-[18px] text-left whitespace-normal hover:border-[#d8a885] hover:bg-[#fff7ee] [@media(width<=540px)]:gap-3 [@media(width<=540px)]:p-4';
function AddPlan({ sessionId }: { sessionId: string }) {
  const { account } = usePlanAccount();
  const focus = useRef<HTMLButtonElement>(null),
    taskFocus = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [task, setTask] = useState<string | null>(null);
  const currentTask = useRef(task);
  useLayoutEffect(() => {
    currentTask.current = task;
  }, [task]);
  const content = (icon: 'compass' | 'plus' | 'check', title: string, copy: string) => (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-[#ffeadb] text-[#9a3717]">
        <Icon name={icon} />
      </span>
      <span>
        <strong className="mb-1 block text-[16px] font-bold">{title}</strong>
        <small className="block text-[14px] font-normal text-muted-foreground">{copy}</small>
      </span>
    </>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) setTask(null);
      }}
    >
      <DialogTrigger render={<Button ref={focus} className="[@media(width<=540px)]:w-full" />}>
        <Icon name="plus" />
        {'Add plan'}
      </DialogTrigger>
      <CatalogModal
        finalFocus={focus}
        title={'Where would you like to start?'}
        description={'Your plans can go beyond our catalog.'}
        footer={<DialogClose render={<Button variant="outline" />}>{'Cancel'}</DialogClose>}
      >
        <div className="grid gap-3">
          <DialogClose render={<Link to="/explore" className={choice} />}>
            {content(
              'compass',
              'Find in the catalog',
              'Explore scholarships and universities already available.',
            )}
          </DialogClose>
          <PrivateOpportunityDialog triggerClassName={choice} onSaved={() => setOpen(false)}>
            {content(
              'plus',
              'Add your own opportunity',
              'Plan for a scholarship or university outside the catalog.',
            )}
          </PrivateOpportunityDialog>
          <Dialog
            open={task !== null}
            onOpenChange={(open) => {
              if (!open) setTask(null);
            }}
          >
            <DialogTrigger
              render={<Button ref={taskFocus} variant="outline" className={choice} />}
              onClick={() => setTask(crypto.randomUUID())}
            >
              {content(
                'check',
                'Create a personal task',
                'From a language test to contacting a referee.',
              )}
            </DialogTrigger>
            {task && (
              <TaskEditor
                sessionId={sessionId}
                account={account}
                taskId={task}
                finalFocus={taskFocus}
                onSaved={() => {
                  if (currentTask.current !== task) return;
                  setTask(null);
                  setOpen(false);
                }}
              />
            )}
          </Dialog>
        </div>
      </CatalogModal>
    </Dialog>
  );
}
