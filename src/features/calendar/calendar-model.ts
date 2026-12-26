import type { ApplicationRound, PublishedDate } from '../catalog/yaml-source';
import { calendarDate, calendarSource } from './calendar-source';

export const validDate = (value: unknown): value is string => calendarDate.safeParse(value).success;
export function normalizeCalendar(raw: unknown) {
  return calendarSource.array().parse(raw).map(event => ({ ...event, start: event.kind === 'official' ? event.start! : '', end: event.kind === 'official' ? event.end || event.start! : '', months: event.kind === 'reference' ? event.months! : [] }));
}
export type CalendarEvent = ReturnType<typeof normalizeCalendar>[number];
// Only confirmed days can mark the grid. Keep partial and disputed dates in the agenda.
export function roundSchedule(round: ApplicationRound) {
  const references: ({ start: string; end: string } | { name: string })[] = [];
  const months = (start: string, end = start) => ({
    start: start.length === 4 ? start + '-01' : start.slice(0, 7),
    end: end.length === 4 ? end + '-12' : end.slice(0, 7),
  });
  const day = (value?: PublishedDate) => typeof value === 'string' ? value : value?.date;
  const events = [round, ...round.routes ?? []].flatMap(record => {
    const dates = 'officialExistenceSources' in record
      ? [record.applicationWindow?.opens, record.applicationWindow?.closes, record.studyIntake]
      : [record.opens, record.deadline];
    const periods: { start: string; end: string }[] = [];
    for (const item of record.milestones ?? []) {
      if ('period' in item) {
        const start = day(item.period.start), end = day(item.period.end);
        if (!start && !end) references.push(item);
        else if (validDate(start) && validDate(end) && start <= end) periods.push({ start, end });
        else if (start && end) references.push(months(start, end));
        else dates.push(item.period.start, item.period.end);
      } else if (item.date) dates.push(item.date);
      else references.push(item);
    }
    const days = dates.map(day);
    for (const date of days) if (date && date.length < 10) references.push(months(date));
    if (record.verification.status !== 'confirmed') return [];
    // A named application period already marks both ends of the same window.
    const namedWindow = periods.some(period => period.start === days[0] && period.end === days[1]);
    return periods.concat((namedWindow ? days.slice(2) : days).filter(validDate).map(start => ({ start, end: start })));
  });
  return { events, references };
}
export function localToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  // Date is only an Intl bridge; UTC on both sides prevents date-only timezone drift.
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year!, month! - 1, day!)));
}
export function monthName(month: number) {
  return new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month - 1, 1)));
}
export type DatedEvent = { kind: 'official' | 'reference' | 'personal'; start: string; end: string; subtype?: 'target' | 'task' | 'event' };
export function status(event: DatedEvent, at: string) {
  if (event.kind === 'reference') return 'reference';
  if (event.kind === 'personal') return event.subtype === 'event' ? event.end < at ? 'past' : event.start <= at ? 'today' : 'planned' : event.start < at ? 'overdue' : event.start === at ? 'today' : 'planned';
  if (event.end < at) return 'past';
  if (event.start > at) return 'upcoming';
  return event.start === event.end ? 'today' : 'current';
}
export function inMonth(event: DatedEvent & { year: number; months: number[] }, year: number, month: number) {
  if (event.kind === 'reference') return event.year === year && event.months.includes(month);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return event.start <= last && event.end >= first;
}
export function includesDay(event: { start: string; end: string }, date: string) {
  return event.start <= date && date <= event.end;
}
export function markers<T extends DatedEvent>(events: T[], date: string) {
  return events.filter(event => event.kind !== 'reference' && includesDay(event, date));
}
export function nextDate(events: DatedEvent[], at: string) {
  return events.flatMap(event => event.kind === 'reference' ? [] : [event.start, event.end]).filter(date => date >= at).sort()[0] || '';
}
export function shiftMonth(year: number, month: number, direction: number) {
  const date = new Date(Date.UTC(year, month - 1 + direction, 1));
  return date.getUTCFullYear() < 1900 || date.getUTCFullYear() > 2200 ? { year, month } : { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}
