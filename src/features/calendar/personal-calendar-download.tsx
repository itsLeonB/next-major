import type { ReactNode } from 'react';
import { PrivateDownload } from '../downloads/private-download';
import { getPlans } from '../plans/plans.functions';
import { getTasks } from '../tasks/tasks.functions';
import { getPersonalEvents } from './personal-events.functions';
import { personalDates, type PersonalDate } from './private-calendar';
import { calendarICS, type DownloadDate } from './calendar-download';
import type { Language } from '../catalog/source';

export function PersonalCalendarDownload({ language,filename,select,children,className,disabled }: { language: Language; filename: string; select?: (dates: PersonalDate[]) => DownloadDate[]; children: ReactNode; className?: string; disabled?: boolean }) {
  const en = language === 'en';
  return <PrivateDownload variant="link" className={className} disabled={disabled} success={en ? 'Your personal calendar is ready to download.' : 'Kalender pribadimu siap diunduh.'} empty={en ? 'Add a target, dated task, or personal event first.' : 'Tambahkan target, tugas bertanggal, atau acara pribadi terlebih dahulu.'} read={async initiatingSessionId => {
    const [plans,tasks,events] = await Promise.all([getPlans({ data: { initiatingSessionId } }),getTasks({ data: { initiatingSessionId } }),getPersonalEvents({ data: { initiatingSessionId } })]);
    const dates = personalDates(plans,tasks,events,language);
    const selected = select ? select(dates) : dates;
    return selected.length ? { filename,content: calendarICS(selected,language),type: 'text/calendar;charset=utf-8' } : null;
  }}>{children}</PrivateDownload>;
}
