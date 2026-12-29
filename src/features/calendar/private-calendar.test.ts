import { test, expect } from 'bun:test';
import { personalDates } from './private-calendar';
import { inMonth, markers, status, localToday, formatDate } from './calendar-model';

const plan = {
  id: 'plan-1',
  opportunityId: 'retired',
  archived: false,
  state: 'saved',
  targetDate: '2028-02-29',
  source: {
    name: 'Retired scholarship',
    provider: 'Provider',
    country: 'japan',
    en: { provider: 'Provider' },
  },
};
const task = {
  id: 'task-1',
  title: 'Reference',
  notes: 'Ask professor',
  dueDate: '2028-02-29',
  planId: plan.id,
  completed: false,
};
const event = {
  id: 'event-1',
  title: 'Interview',
  notes: 'Bring CV',
  date: '2028-02-28',
  endDate: '2028-03-02',
  allDay: false,
  time: '23:00',
  endTime: '01:30',
  location: 'Online',
  url: 'https://example.org',
  planId: plan.id,
};
test('combined personal dates reuse retained Plan details and exclude archived/submitted targets, completed/undated tasks only', () => {
  const plans = [
    plan,
    { ...plan, id: 'archived', archived: true },
    { ...plan, id: 'submitted', state: 'submitted' },
  ];
  const tasks = [
    task,
    { ...task, id: 'done', completed: true },
    { ...task, id: 'undated', dueDate: '' },
    { ...task, id: 'archived-task', planId: 'archived' },
  ];
  const dates = personalDates(plans, tasks, [event]);
  expect(dates.map((date) => date.subtype)).toEqual(['target', 'task', 'task', 'event']);
  expect(dates[0]).toMatchObject({
    title: 'Personal preparation target',
    plan: { source: { name: 'Retired scholarship' } },
    start: '2028-02-29',
  });
  expect(dates[2]).toMatchObject({ plan: { archived: true } });
  expect(dates[3]).toMatchObject({ allDay: false, time: '23:00', endTime: '01:30' });
});
test('inclusive multi-day personal markers span leap days and month boundaries, with past rather than overdue event status', () => {
  const [date] = personalDates([], [], [event]);
  for (const day of ['2028-02-28', '2028-02-29', '2028-03-01', '2028-03-02'])
    expect(markers([date!], day)).toEqual([date!]);
  expect(markers([date!], '2028-03-03')).toEqual([]);
  expect(inMonth(date!, 2028, 2)).toBe(true);
  expect(inMonth(date!, 2028, 3)).toBe(true);
  expect(status(date!, '2028-02-27')).toBe('planned');
  expect(status(date!, '2028-03-01')).toBe('today');
  expect(status(date!, '2028-03-03')).toBe('past');
});
test('date-only and wall-clock values do not drift around local midnight in opposite time zones', () => {
  const previous = process.env.TZ;
  try {
    for (const [zone, at, expected] of [
      ['Pacific/Honolulu', '2028-03-01T09:59:00Z', '2028-02-29'],
      ['Pacific/Honolulu', '2028-03-01T10:01:00Z', '2028-03-01'],
      ['Pacific/Kiritimati', '2028-02-29T09:59:00Z', '2028-02-29'],
      ['Pacific/Kiritimati', '2028-02-29T10:01:00Z', '2028-03-01'],
    ]) {
      process.env.TZ = zone;
      expect(localToday(new Date(at!))).toBe(expected!);
      expect(formatDate('2028-02-29')).toBe('29 Feb 2028');
      expect(personalDates([], [], [event])[0]).toMatchObject({
        start: '2028-02-28',
        time: '23:00',
      });
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
