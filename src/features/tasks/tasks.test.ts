import { test, expect } from 'bun:test';
import { taskFields, filterTasks } from './tasks';

test('personal task fields keep date-only and plain text semantics, with strict limits', () => {
  const fields = {
    title: '  Book IELTS  ',
    notes: '  日本語 <b>literal</b>\nSecond line  ',
    dueDate: '2028-02-29',
    planId: null,
    completed: false,
  };
  expect(taskFields.parse(fields)).toEqual({
    ...fields,
    title: 'Book IELTS',
    notes: '日本語 <b>literal</b>\nSecond line',
  });
  for (const patch of [
    { title: '' },
    { title: '   ' },
    { title: 'a'.repeat(181) },
    { title: 42 },
    { notes: 'a'.repeat(2001) },
    { notes: '\0' },
    { dueDate: '2027-02-29' },
    { dueDate: '1899-01-01' },
    { dueDate: '2201-01-01' },
    { dueDate: '2026-1-01' },
    { dueDate: '2026-01-01T00:00:00Z' },
    { planId: 'foreign-not-uuid' },
    { completed: 'true' },
    { studentId: 'forged' },
  ])
    expect(taskFields.safeParse({ ...fields, ...patch }).success).toBe(false);
  expect(taskFields.parse({ ...fields, dueDate: '', title: 'Book\nIELTS\ttest' }).title).toBe(
    'Book IELTS test',
  );
});

test('task filters keep linked completed rows and sort unfinished/date-only first without changing input', () => {
  const rows = [
    { title: 'done', completed: true, dueDate: '2020-01-01', planId: 'one' },
    { title: 'undated', completed: false, dueDate: '', planId: null },
    { title: 'later', completed: false, dueDate: '2028-01-01', planId: 'one' },
    { title: 'first', completed: false, dueDate: '2027-01-01', planId: 'other' },
  ];
  expect(filterTasks(rows, 'open').map((row) => row.title)).toEqual(['first', 'later', 'undated']);
  expect(filterTasks(rows, 'done').map((row) => row.title)).toEqual(['done']);
  expect(filterTasks(rows, 'all').map((row) => row.title)).toEqual([
    'first',
    'later',
    'undated',
    'done',
  ]);
  expect(filterTasks(rows, 'open', 'one').map((row) => row.title)).toEqual(['later', 'done']);
  expect(rows[0].title).toBe('done');
});
