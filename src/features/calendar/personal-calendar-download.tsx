import type { ReactNode } from 'react';
import { PrivateDownload } from '../downloads/private-download';
import { getPlans } from '../plans/plans.functions';
import { getTasks } from '../tasks/tasks.functions';
import { getPersonalEvents } from './personal-events.functions';
import { personalDates, type PersonalDate } from './private-calendar';
import { calendarICS, type DownloadDate } from './calendar-download';

export function PersonalCalendarDownload({
  filename,
  select,
  children,
  className,
  disabled,
}: {
  filename: string;
  select?: (dates: PersonalDate[]) => DownloadDate[];
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <PrivateDownload
      variant="link"
      className={className}
      disabled={disabled}
      success={'Your personal calendar is ready to download.'}
      empty={'Add a target, dated task, or personal event first.'}
      read={async (initiatingSessionId) => {
        const [plans, tasks, events] = await Promise.all([
          getPlans({ data: { initiatingSessionId } }),
          getTasks({ data: { initiatingSessionId } }),
          getPersonalEvents({ data: { initiatingSessionId } }),
        ]);
        const dates = personalDates(plans, tasks, events);
        const selected = select ? select(dates) : dates;
        return selected.length
          ? { filename, content: calendarICS(selected), type: 'text/calendar;charset=utf-8' }
          : null;
      }}
    >
      {children}
    </PrivateDownload>
  );
}
