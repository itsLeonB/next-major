import { validDate } from './calendar-model';

type Plan = {
  id: string;
  opportunityId: string;
  archived: boolean;
  state: string;
  targetDate: string;
  source: { name: string; provider: string; country: string; en: { provider: string } };
};
type Task = {
  id: string;
  planId: string | null;
  title: string;
  notes: string;
  dueDate: string;
  completed: boolean;
};
type Event = {
  id: string;
  planId: string | null;
  title: string;
  notes: string;
  date: string;
  endDate: string;
  allDay: boolean;
  time: string;
  endTime: string;
  location: string;
  url: string;
};
export type PersonalDate = {
  id: string;
  originalId: string;
  kind: 'personal';
  subtype: 'target' | 'task' | 'event';
  start: string;
  end: string;
  year: number;
  months: number[];
  title: string;
  note: string;
  plan?: Plan;
  allDay: boolean;
  time: string;
  endTime: string;
  location: string;
  url: string;
};
// Compose only in the signed-in view. Never add these records to the public Calendar query.
export function personalDates(plans: Plan[], tasks: Task[], events: Event[]): PersonalDate[] {
  const row = (
    subtype: PersonalDate['subtype'],
    id: string,
    start: string,
    end: string,
    title: string,
    note: string,
    planId: string | null,
  ): PersonalDate => ({
    id: `personal-${subtype}-${id}`,
    originalId: id,
    kind: 'personal',
    subtype,
    start,
    end,
    year: Number(start.slice(0, 4)),
    months: [],
    title,
    note,
    plan: plans.find((plan) => plan.id === planId),
    allDay: true,
    time: '',
    endTime: '',
    location: '',
    url: '',
  });
  return [
    ...plans
      .filter((plan) => !plan.archived && plan.state !== 'submitted' && validDate(plan.targetDate))
      .map((plan) =>
        row(
          'target',
          plan.id,
          plan.targetDate,
          plan.targetDate,
          'Personal preparation target',
          'A date you set yourself; not an official deadline.',
          plan.id,
        ),
      ),
    ...tasks
      .filter((task) => !task.completed && validDate(task.dueDate))
      .map((task) =>
        row('task', task.id, task.dueDate, task.dueDate, task.title, task.notes, task.planId),
      ),
    ...events.map((event) => ({
      ...row('event', event.id, event.date, event.endDate, event.title, event.notes, event.planId),
      allDay: event.allDay,
      time: event.time,
      endTime: event.endTime,
      location: event.location,
      url: event.url,
    })),
  ];
}
