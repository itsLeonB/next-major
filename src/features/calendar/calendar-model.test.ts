import { test, expect } from 'bun:test';
import {
  validDate,
  normalizeCalendar,
  status,
  inMonth,
  markers,
  nextDate,
  formatDate,
  localToday,
  shiftMonth,
} from './calendar-model';
import calendar from '../../../docs/research/catalog-archive/calendar_events.json' with { type: 'json' };

const official = calendar.find((event) => event.id === 'lpdp-round2-2026')!;
const events = normalizeCalendar(calendar);

test('calendar dates reject impossible days and support leap years within 1900–2200', () => {
  for (const day of ['2026-12-03', '2028-02-29', '2000-02-29', '2200-12-31'])
    expect(validDate(day)).toBe(true);
  for (const day of [
    '',
    null,
    20261203,
    '2026-2-03',
    '2026-02-29',
    '1900-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-01-00',
    '2026-12-03T00:00:00Z',
    '1899-12-31',
    '2201-01-01',
  ])
    expect(validDate(day)).toBe(false);
});

test('source dates, IDs, months and years survive without creating dates for month references', () => {
  expect(events.map((event) => event.id)).toEqual(calendar.map((event) => event.id));
  for (const source of calendar) {
    const event = events.find((event) => event.id === source.id)!;
    expect(event).toMatchObject(source);
    if (event.kind === 'reference') {
      expect(event.start).toBe('');
      expect(event.end).toBe('');
      expect(status(event, '2028-01-01')).toBe('reference');
      expect(inMonth(event, source.year + 1, source.months![0]!)).toBe(false);
    }
  }
});

test('official periods include the last day without implying application status', () => {
  const [event] = normalizeCalendar([official]);
  expect(status(event!, '2026-06-29')).toBe('upcoming');
  expect(status(event!, '2026-06-30')).toBe('current');
  expect(status(event!, '2026-07-31')).toBe('current');
  expect(status(event!, '2026-08-01')).toBe('past');
  const [single] = normalizeCalendar([{ ...official, start: '2026-07-01', end: undefined }]);
  expect(status(single!, '2026-07-01')).toBe('today');
  expect(single!.end).toBe('2026-07-01');
});

test('month overlap, leap days, and year boundaries retain date-only semantics', () => {
  const [event] = normalizeCalendar([{ ...official, start: '2026-12-31', end: '2027-01-01' }]);
  expect(inMonth(event!, 2026, 11)).toBe(false);
  expect(inMonth(event!, 2026, 12)).toBe(true);
  expect(inMonth(event!, 2027, 1)).toBe(true);
  expect(inMonth(event!, 2027, 2)).toBe(false);
  const [leap] = normalizeCalendar([
    { ...official, year: 2028, start: '2028-02-29', end: '2028-02-29' },
  ]);
  expect(inMonth(leap!, 2028, 2)).toBe(true);
  expect(inMonth(leap!, 2028, 3)).toBe(false);
  expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  expect(shiftMonth(1900, 1, -1)).toEqual({ year: 1900, month: 1 });
  expect(shiftMonth(2200, 12, 1)).toEqual({ year: 2200, month: 12 });
});

test('markers cover every day of a period; next dates use only boundaries', () => {
  const list = normalizeCalendar([
    official,
    ...calendar.filter((event) => event.kind === 'reference'),
  ]);
  expect(markers(list, '2026-06-30').map((event) => event.id)).toEqual([official.id]);
  expect(markers(list, '2026-07-15').map((event) => event.id)).toEqual([official.id]);
  expect(markers(list, '2026-07-31').map((event) => event.id)).toEqual([official.id]);
  expect(nextDate(list, '2026-07-01')).toBe('2026-07-31');
  expect(nextDate(list, '2026-07-31')).toBe('2026-07-31');
  expect(nextDate(list, '2026-08-01')).toBe('');
});

test('formatting cannot move date-only records across time zones; today uses the local calendar', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Pacific/Kiritimati', 'America/Los_Angeles', 'Asia/Jakarta']) {
      process.env.TZ = zone;
      expect(formatDate('2026-07-01')).toBe('1 Jul 2026');
      expect(formatDate('2028-02-29')).toBe('29 Feb 2028');
      expect(localToday(new Date(2026, 6, 1, 0, 1))).toBe('2026-07-01');
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
