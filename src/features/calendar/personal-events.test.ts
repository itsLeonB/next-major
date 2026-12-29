import { test, expect } from 'bun:test';
import { eventFields, createEventInput, editEventInput, removeEventInput } from './personal-events';

const fields = {
  title: 'Education fair',
  date: '2028-02-29',
  endDate: '',
  allDay: true,
  time: '',
  endTime: '',
  planId: null,
  location: 'Hall & online',
  notes: 'Bring a CV.',
  url: 'https://example.org/fair',
};
test('personal events retain date-only ranges, literal text, safe links and all-day values', () => {
  expect(eventFields.parse(fields)).toEqual({
    ...fields,
    endDate: '2028-02-29',
    url: 'https://example.org/fair',
  });
  expect(
    eventFields.parse({
      ...fields,
      title: ' <b>Fair</b>\nDay two ',
      allDay: false,
      time: '23:00',
      endTime: '01:30',
      endDate: '2028-03-01',
    }),
  ).toMatchObject({
    title: '<b>Fair</b> Day two',
    date: '2028-02-29',
    endDate: '2028-03-01',
    time: '23:00',
    endTime: '01:30',
    allDay: false,
  });
});
test('invalid date/time ranges, URLs, limits, owners and versions fail at input boundaries', () => {
  for (const patch of [
    { title: '' },
    { title: 'a'.repeat(181) },
    { location: 'a'.repeat(201) },
    { notes: 'a'.repeat(2001) },
    { date: '2027-02-29' },
    { endDate: '2028-02-28' },
    { date: '1899-12-31' },
    { date: '2201-01-01' },
    { allDay: 'true' },
    { allDay: false, time: '' },
    { allDay: false, time: '24:00' },
    { allDay: false, time: '09:00', endTime: '08:59' },
    { planId: 'not-a-uuid' },
  ])
    expect(eventFields.safeParse({ ...fields, ...patch }).success).toBe(false);
  for (const url of [
    'javascript:alert(1)',
    'data:text/html,hello',
    '//example.org',
    'https://user:pass@example.org/',
    'https://example.org/\nattack',
    'not a URL',
    'a'.repeat(2001),
  ])
    expect(eventFields.safeParse({ ...fields, url }).success).toBe(false);
  expect(eventFields.parse({ ...fields, notes: 'Literal <b>notes</b>\u0000 remain' }).notes).toBe(
    'Literal <b>notes</b> remain',
  );
  const data = { initiatingSessionId: 'sess_test', eventId: crypto.randomUUID(), fields };
  expect(createEventInput.safeParse({ ...data, studentId: 'foreign' }).success).toBe(false);
  expect(editEventInput.safeParse({ ...data, version: -1 }).success).toBe(false);
  expect(
    removeEventInput.safeParse({
      initiatingSessionId: data.initiatingSessionId,
      eventId: data.eventId,
      version: 0,
    }).success,
  ).toBe(true);
  expect(eventFields.parse({ ...fields, time: 'stale', endTime: 'stale' })).toMatchObject({
    allDay: true,
    time: '',
    endTime: '',
  });
  expect(eventFields.parse({ ...fields, allDay: false, time: '09:00' })).toMatchObject({
    time: '09:00',
    endTime: '09:00',
  });
});
