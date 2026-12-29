import { display } from '../catalog/application-dates';
import type { ApplicationRound, PublishedDate } from '../catalog/yaml-source';
import { calendarDate, calendarSource } from './calendar-source';

export const validDate = (value: unknown): value is string => calendarDate.safeParse(value).success;
export function normalizeCalendar(raw: unknown) {
  return calendarSource
    .array()
    .parse(raw)
    .map((event) => ({
      ...event,
      start: event.kind === 'official' ? event.start! : '',
      end: event.kind === 'official' ? event.end || event.start! : '',
      months: event.kind === 'reference' ? event.months! : [],
    }));
}
export type CalendarEvent = ReturnType<typeof normalizeCalendar>[number];
// Names are unique within this schedule; fixed-width code units preserve every character.
export function milestoneKey(name: string) {
  return (
    'milestone' +
    name
      .split('')
      .map((character) => character.charCodeAt(0).toString(16).padStart(4, '0'))
      .join('')
  );
}

// Only confirmed days can mark the grid. Keep partial and disputed dates in the agenda.
export function roundSchedule(round: ApplicationRound) {
  const references: ({ start: string; end: string } | { name: string })[] = [];
  const months = (start: string, end = start) => ({
    start: start.length === 4 ? start + '-01' : start.slice(0, 7),
    end: end.length === 4 ? end + '-12' : end.slice(0, 7),
  });
  const day = (value?: PublishedDate) => (typeof value === 'string' ? value : value?.date);
  const events = [round, ...(round.routes ?? [])].flatMap((record) => {
    const isRound = 'officialExistenceSources' in record;
    const events: {
      key: string;
      title: string;
      note: string;
      sourceUrl: string;
      start: string;
      end: string;
    }[] = [];
    function add(key: string, label: string, from?: PublishedDate, to = from) {
      const start = day(from),
        end = day(to);
      if (!start || !end) return;
      if (!validDate(start) || !validDate(end) || start > end) {
        references.push(months(start, end));
      } else if (record.verification.status === 'confirmed') {
        events.push({
          key: (isRound ? '' : record.id) + '_' + key,
          title: [round.name, isRound ? '' : record.name, label].filter(Boolean).join(': '),
          note: from === to ? display(from) : display(from) + ' to ' + display(to),
          sourceUrl: record.verification.officialSourceUrls[0]!,
          start,
          end,
        });
      }
    }
    const opens = isRound ? record.applicationWindow?.opens : record.opens;
    const closes = isRound ? record.applicationWindow?.closes : record.deadline;
    const namedWindow =
      opens &&
      closes &&
      record.milestones?.some(
        (item) =>
          'period' in item &&
          day(item.period.start) === day(opens) &&
          day(item.period.end) === day(closes),
      );
    if (!namedWindow) {
      add('opens', 'Applications open', opens);
      if (isRound) add('closes', 'Applications close', closes);
      else add('deadline', 'Deadline', closes);
    }
    if (isRound) add('intake', 'Study intake', record.studyIntake);
    for (const item of record.milestones ?? []) {
      const key = milestoneKey(item.name);
      if ('period' in item) {
        const { start, end } = item.period;
        if (!start && !end) references.push(item);
        else add(key, item.name, start ?? end, end);
      } else if (item.date) add(key, item.name, item.date);
      else references.push(item);
    }
    return events;
  });
  return { events, references };
}
export function localToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  // Date is only an Intl bridge; UTC on both sides prevents date-only timezone drift.
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year!, month! - 1, day!)));
}
export function monthName(month: number) {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, month - 1, 1)),
  );
}
export type DatedEvent = {
  kind: 'official' | 'reference' | 'personal';
  start: string;
  end: string;
  subtype?: 'target' | 'task' | 'event';
};
export function status(event: DatedEvent, at: string) {
  if (event.kind === 'reference') return 'reference';
  if (event.kind === 'personal')
    return event.subtype === 'event'
      ? event.end < at
        ? 'past'
        : event.start <= at
          ? 'today'
          : 'planned'
      : event.start < at
        ? 'overdue'
        : event.start === at
          ? 'today'
          : 'planned';
  if (event.end < at) return 'past';
  if (event.start > at) return 'upcoming';
  return event.start === event.end ? 'today' : 'current';
}
export function inMonth(
  event: DatedEvent & ({ kind: 'official' } | { year: number; months: number[] }),
  year: number,
  month: number,
) {
  if (event.kind === 'reference') return event.year === year && event.months.includes(month);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return event.start <= last && event.end >= first;
}
export function includesDay(event: { start: string; end: string }, date: string) {
  return event.start <= date && date <= event.end;
}
export function markers<T extends DatedEvent>(events: T[], date: string) {
  return events.filter((event) => event.kind !== 'reference' && includesDay(event, date));
}
export function nextDate(events: DatedEvent[], at: string) {
  return (
    events
      .flatMap((event) => (event.kind === 'reference' ? [] : [event.start, event.end]))
      .filter((date) => date >= at)
      .sort()[0] || ''
  );
}
export function shiftMonth(year: number, month: number, direction: number) {
  const date = new Date(Date.UTC(year, month - 1 + direction, 1));
  return date.getUTCFullYear() < 1900 || date.getUTCFullYear() > 2200
    ? { year, month }
    : { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}
