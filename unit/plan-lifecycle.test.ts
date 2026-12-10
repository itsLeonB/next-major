import { test, expect } from 'bun:test';
import { isValidDate, localDay, canSubmit, lifecycleInput, displayPlanDate } from '../src/features/plans/lifecycle';

test('date display matches source missing-date text without normalizing invalid dates', () => {
  for (const date of ['', '2026-02-30', 'not-a-date']) {
    expect(displayPlanDate(date, 'id')).toBe('Belum ditentukan');
    expect(displayPlanDate(date, 'en')).toBe('Not set');
  }
  expect(displayPlanDate('2028-02-29', 'id')).toBe('29 Feb 2028');
  expect(displayPlanDate('2028-02-29', 'en')).toBe('29 Feb 2028');
});

// Port of legacy model.test.cjs date/target/submission cases; no browser storage model.
test('date-only planning accepts leap days and the 1900–2200 range, never overflow or timestamps', () => {
  for (const date of ['1900-01-01', '2000-02-29', '2028-02-29', '2200-12-31']) expect(isValidDate(date)).toBe(true);
  for (const date of ['', '1899-12-31', '2201-01-01', '1900-02-29', '2100-02-29', '2026-02-30', '2026-04-31', '2026-1-01', '2026-01-01T00:00:00Z']) expect(isValidDate(date)).toBe(false);
});

test('submission uses the Student calendar day on both sides of midnight, not the server day', () => {
  const instant = new Date('2026-07-01T00:30:00Z');
  expect(localDay('America/Los_Angeles', instant)).toBe('2026-06-30');
  expect(canSubmit('2026-07-01', 'America/Los_Angeles', instant)).toBe(false);
  expect(canSubmit('2026-06-30', 'America/Los_Angeles', instant)).toBe(true);
  const beforeUTC = new Date('2026-06-30T17:30:00Z');
  expect(localDay('Asia/Jakarta', beforeUTC)).toBe('2026-07-01');
  expect(canSubmit('2026-07-01', 'Asia/Jakarta', beforeUTC)).toBe(true);
  expect(canSubmit('2026-07-02', 'Asia/Jakarta', beforeUTC)).toBe(false);
  expect(canSubmit('2026-02-30', 'Asia/Jakarta', beforeUTC)).toBe(false);
  expect(canSubmit('2026-07-01', 'Invalid/Zone', beforeUTC)).toBe(false);
});

test('the RPC boundary requires a valid zone and explicit provider-submission confirmation; rejects owner and today claims', () => {
  const base = { initiatingSessionId: 'session', planId: '00000000-0000-4000-8000-000000000001' };
  const submit = { ...base, action: 'submit', submittedAt: '2026-06-30', timeZone: 'Asia/Jakarta', confirmed: true };
  expect(lifecycleInput.safeParse(submit).success).toBe(true);
  for (const input of [{ ...submit, confirmed: false }, { ...submit, timeZone: 'Invalid/Zone' }, { ...submit, timeZone: '+24:00' }, { ...submit, submittedAt: '' }, { ...submit, submittedAt: '2026-02-30' }, { ...submit, today: '2200-12-31' }, { ...submit, studentId: 'foreign' }]) expect(lifecycleInput.safeParse(input).success).toBe(false);
  expect(lifecycleInput.safeParse({ ...base, action: 'target', targetDate: '' }).success).toBe(true);
  expect(lifecycleInput.safeParse({ ...base, action: 'target', targetDate: '2026-02-30' }).success).toBe(false);
  expect(lifecycleInput.safeParse({ ...base, action: 'undo' }).success).toBe(true);
  expect(lifecycleInput.safeParse({ ...base, action: 'archive', archived: false }).success).toBe(true);
});
