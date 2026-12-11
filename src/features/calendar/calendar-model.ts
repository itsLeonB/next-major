import { calendarDate, calendarSource } from './calendar-source';
import type { Language } from '../catalog/source';

export const validDate = (value: unknown): value is string => calendarDate.safeParse(value).success;
export function normalizeCalendar(raw: unknown) {
  return calendarSource.array().parse(raw).map(event => ({ ...event, start: event.kind === 'official' ? event.start! : '', end: event.kind === 'official' ? event.end || event.start! : '', months: event.kind === 'reference' ? event.months! : [] }));
}
export type CalendarEvent = ReturnType<typeof normalizeCalendar>[number];
export function localToday(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function formatDate(value: string, language: Language) {
  const [year, month, day] = value.split('-').map(Number);
  // Date is only an Intl bridge; UTC on both sides prevents date-only timezone drift.
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year!, month! - 1, day!)));
}
export function monthName(month: number, language: Language) {
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'id-ID', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month - 1, 1)));
}
export type DatedEvent = { kind: 'official' | 'reference' | 'personal'; start: string; end: string; subtype?: 'target' | 'task' | 'event' };
export function status(event: DatedEvent, at: string) {
  if (event.kind === 'reference') return 'reference';
  if (event.kind === 'personal') return event.subtype === 'event' ? event.end < at ? 'past' : event.start <= at ? 'today' : 'planned' : event.start < at ? 'overdue' : event.start === at ? 'today' : 'planned';
  if (event.end < at) return 'closed';
  if (event.start > at) return 'upcoming';
  return event.start === event.end ? 'deadline' : 'open';
}
export function inMonth(event: DatedEvent & { year: number; months: number[] }, year: number, month: number) {
  if (event.kind === 'reference') return event.year === year && event.months.includes(month);
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return event.start <= last && event.end >= first;
}
export function markers<T extends DatedEvent>(events: T[], date: string) {
  return events.filter(event => event.kind !== 'reference' && (event.kind === 'personal' && event.subtype === 'event' ? event.start <= date && event.end >= date : event.start === date || event.end === date));
}
export function nextDate(events: DatedEvent[], at: string) {
  return events.flatMap(event => event.kind === 'reference' ? [] : [event.start, event.end]).filter(date => date >= at).sort()[0] || '';
}
export function shiftMonth(year: number, month: number, direction: number) {
  const date = new Date(Date.UTC(year, month - 1 + direction, 1));
  return date.getUTCFullYear() < 1900 || date.getUTCFullYear() > 2200 ? { year, month } : { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}
