import { test, expect } from 'bun:test';
import { calendarICS } from './calendar-download';
import { personalDates } from './private-calendar';
import { roundSchedule } from './calendar-model';
import type { ApplicationRound } from '../catalog/yaml-source';
import type { PublicCalendarEvent } from '../../db/calendar.server';

const now = new Date('2026-12-03T12:34:56Z');
const plan = {
  id: 'plan-one',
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
  id: 'task-one',
  planId: plan.id,
  title: 'Ask for a reference',
  notes: 'Ask the lecturer.',
  dueDate: '2028-02-29',
  completed: false,
};
const event = {
  id: 'event-one',
  planId: plan.id,
  title: 'Practice interview',
  notes: 'Bring the draft.',
  date: '2028-02-29',
  endDate: '2028-03-02',
  allDay: true,
  time: '',
  endTime: '',
  location: 'Study room',
  url: 'https://example.edu/meeting',
};
const unfold = (value: string) => value.replace(/\r\n[ \t]/g, '');
const official: PublicCalendarEvent = {
  id: 'lpdp_2026-2__0',
  programId: 'lpdp',
  kind: 'official',
  year: 2026,
  months: [],
  start: '2026-06-30',
  end: '2026-07-31',
  sourceUrl: 'https://lpdp.kemenkeu.go.id/',
  checkedAt: undefined,
  title: 'Scholarship applications',
  note: 'Verify the current announcement.',
  opportunity: {
    id: 'lpdp',
    kind: 'scholarship',
    name: 'LPDP Scholarship',
    provider: 'LPDP',
    countryID: 'indonesia',
    country: 'Indonesia',
    logoPath: '',
    logoLabel: '',
    logoDark: false,
  },
};
test('combined owner Calendar exports retained targets, tasks and inclusive all-day events with their provenance', () => {
  const rows = personalDates([plan], [task], [event]);
  const text = unfold(calendarICS(rows, now));
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  expect(text).toContain('SUMMARY:Personal target: Retired scholarship');
  expect(text).toContain('SUMMARY:Personal task: Ask for a reference');
  expect(text).toContain('SUMMARY:Personal event: Practice interview');
  expect(text).toContain('DTSTAMP:20261203T123456Z');
  expect(text).toContain('DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301');
  expect(text).toContain('DTEND;VALUE=DATE:20280303');
  expect(text).toContain('Linked plan: Retired scholarship');
  expect(text).toContain('LOCATION:Study room\r\nURL:https://example.edu/meeting');
  expect(text).not.toContain('Official schedule');
});
test('target identities cannot inject calendar properties through a malformed source ID', () => {
  const rows = personalDates([{ ...plan, opportunityId: 'bad\nUID:injected' }], [], []);
  expect(calendarICS(rows, now)).not.toContain('BEGIN:VEVENT');
});
test('Catalog UIDs keep full source IDs distinct without accepting oversized segments', () => {
  const id = 'a'.repeat(180);
  const route = (suffix: string) => ({
    ...official,
    id: 'catalog_' + id + '_' + id + '_' + suffix + '_deadline',
  });
  const text = unfold(
    calendarICS([route('direct'), route('local'), route('direct'), route(id + 'a')], now),
  );
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  for (const suffix of ['direct', 'local'])
    expect(text).toContain('UID:nextmajor-calendar-' + route(suffix).id + '@nextmajor.local');
});
test('a named application period exports once instead of repeating its opening and closing dates', () => {
  const verification = {
    status: 'confirmed' as const,
    sourceUrls: ['https://example.edu/'],
    officialSourceUrls: ['https://example.edu/'],
  };
  const round: ApplicationRound = {
    id: '2026',
    name: 'Award',
    officialExistenceSources: verification.sourceUrls,
    verification,
    applicationBounds: { opens: undefined, closes: undefined },
    applicationWindow: { opens: '2026-06-30', closes: '2026-07-31' },
    milestones: [{ name: 'Applications', period: { start: '2026-06-30', end: '2026-07-31' } }],
  };
  expect(roundSchedule(round).events).toMatchObject([
    { start: '2026-06-30', end: '2026-07-31', title: 'Award: Applications' },
  ]);
});
test('Milestone exports retain full long identities and distinguish punctuation and Unicode names', () => {
  const id = 'a'.repeat(180);
  const names = ['A/B', 'A_B', '面接 🌸'.repeat(100), '\ud800', '\ufffd'];
  const verification = {
    status: 'confirmed' as const,
    sourceUrls: ['https://example.edu/'],
    officialSourceUrls: ['https://example.edu/'],
  };
  const round: ApplicationRound = {
    id,
    name: 'Award',
    officialExistenceSources: verification.sourceUrls,
    verification,
    applicationBounds: { opens: undefined, closes: undefined },
    routes: [
      {
        id,
        name: 'Route',
        verification,
        applicationBounds: { opens: undefined, closes: undefined },
        milestones: names.map((name) => ({ name, date: '2030-07-02' })),
      },
    ],
  };
  const rows = roundSchedule(round).events.map((date) => ({
    ...official,
    ...date,
    id: `catalog_${id}_${round.id}_${date.key}`,
  }));
  const text = unfold(calendarICS(rows, now));
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(names.length);
  expect(new Set(text.match(/^UID:.+$/gm)).size).toBe(names.length);
});
test('official date exports retain historical cycles and exclude reference months, duplicates and invalid/reversed ranges', () => {
  const reference = {
    ...official,
    id: 'reference',
    kind: 'reference' as const,
    datePrecision: 'month' as const,
    months: [7],
  };
  const text = unfold(
    calendarICS(
      [
        official,
        official,
        reference,
        { ...official, id: 'impossible', start: '2027-02-29' },
        { ...official, id: 'reverse', start: '2027-01-01' },
      ],
      now,
    ),
  );
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(text).toContain('DTSTART;VALUE=DATE:20260630\r\nDTEND;VALUE=DATE:20260801');
  expect(text).toContain('SUMMARY:Official schedule: LPDP Scholarship');
  expect(text).toContain('Source: ' + official.sourceUrl);
  expect(text).toContain('Recheck the provider’s current announcement.');
  expect(text).not.toContain('UID:nextmajor-calendar-reference');
});
test('all-day exclusive ends cross month, leap-day and year boundaries without changing the entered date', () => {
  for (const [start, end, exclusive] of [
    ['2026-12-01', '2026-12-31', '20270101'],
    ['2028-02-01', '2028-02-29', '20280301'],
    ['2026-04-30', '2026-04-30', '20260501'],
  ]) {
    const text = unfold(calendarICS([{ ...official, start, end }], now));
    expect(text).toContain('DTSTART;VALUE=DATE:' + start.replaceAll('-', ''));
    expect(text).toContain('DTEND;VALUE=DATE:' + exclusive);
  }
});
test('timed personal events retain local wall-clock dates across midnight and opposite time zones, never add UTC or all-day offsets', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Pacific/Honolulu', 'Pacific/Kiritimati', 'America/New_York']) {
      process.env.TZ = zone;
      const dates = personalDates(
        [],
        [],
        [
          {
            ...event,
            allDay: false,
            date: '2028-02-29',
            endDate: '2028-03-01',
            time: '23:30',
            endTime: '00:15',
          },
        ],
      );
      const text = unfold(calendarICS(dates, now));
      expect(text).toContain('DTSTART:20280229T233000\r\nDTEND:20280301T001500');
      expect(text).not.toContain('VALUE=DATE');
      expect(text).not.toContain('TZID');
      expect(text).not.toContain('233000Z');
      expect(text).toContain('Times use your local calendar time');
      expect(calendarICS([{ ...dates[0], time: '25:00' }], now)).not.toContain('BEGIN:VEVENT');
      expect(
        calendarICS([{ ...dates[0], end: dates[0].start, endTime: '01:00' }], now),
      ).not.toContain('BEGIN:VEVENT');
    }
  } finally {
    process.env.TZ = previous;
  }
});
test('UTF-8 folding and ICS escaping preserve punctuation/newlines and prevent text or URLs from injecting events', () => {
  const notes = '日本語 🌸 '.repeat(30) + '\nOne, two; path\\file\rEND:VEVENT\r\nBEGIN:VEVENT';
  const dates = personalDates(
    [],
    [],
    [
      {
        ...event,
        notes,
        title: 'Interview, draft; notes\\folder',
        location: 'Office, A; floor 2',
        url: 'javascript:alert(1)',
      },
    ],
  );
  const ics = calendarICS(dates, now),
    text = unfold(ics);
  expect(text.match(/BEGIN:VEVENT\r\n/g)).toHaveLength(1);
  expect(text).toContain('One\\, two\\; path\\\\file\\nEND:VEVENT\\nBEGIN:VEVENT');
  expect(text).toContain('LOCATION:Office\\, A\\; floor 2');
  expect(text).not.toContain('URL:javascript');
  expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  for (const line of ics.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(72);
  expect(calendarICS([{ ...dates[0], id: 'bad\nUID:injected' }], now)).not.toContain(
    'BEGIN:VEVENT',
  );
});
test('UIDs stay stable after date, time, language and title edits, and keep the retained target UID', () => {
  const first = unfold(calendarICS(personalDates([plan], [], [event]), now));
  const second = unfold(
    calendarICS(
      personalDates(
        [{ ...plan, targetDate: '2029-01-01' }],
        [],
        [
          {
            ...event,
            title: 'Changed',
            date: '2029-01-01',
            endDate: '2029-01-01',
            allDay: false,
            time: '12:00',
            endTime: '13:00',
          },
        ],
      ),
      now,
    ),
  );
  expect(first.match(/^UID:.+$/gm)).toEqual(second.match(/^UID:.+$/gm));
  expect(first).toContain('UID:nextmajor-calendar-personal-retired@nextmajor.local');
});
