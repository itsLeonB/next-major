import { test, expect } from 'bun:test';
import {
  CHECKS,
  preparationProgress,
  levelInfo,
  noteInput,
  checkInput,
  comparisonInput,
} from './preparation';

// Cases retained from tests/model.test.cjs and the legacy levelInfo display.
test('preparation tracks five real checks and returns to saved when all clear', () => {
  const checks = {
    eligibility: false,
    cv: false,
    academic: false,
    statement: false,
    reference: false,
  };
  expect(preparationProgress(checks, 'saved')).toEqual({
    completed: 0,
    ready: false,
    next: 'eligibility',
    state: 'saved',
  });
  checks.eligibility = true;
  expect(preparationProgress(checks, 'saved')).toEqual({
    completed: 1,
    ready: false,
    next: 'cv',
    state: 'preparing',
  });
  expect(preparationProgress(checks, 'submitted').state).toBe('submitted');
  for (const key of CHECKS) checks[key] = true;
  expect(preparationProgress(checks, 'preparing')).toEqual({
    completed: 5,
    ready: true,
    next: null,
    state: 'preparing',
  });
  for (const key of CHECKS) checks[key] = false;
  expect(preparationProgress(checks, 'preparing').state).toBe('saved');
});

test('the existing five reward levels retain their thresholds and display progress', () => {
  expect(levelInfo(0)).toMatchObject({ level: 0, current: { name: 'Explorer' }, percent: 0 });
  expect(levelInfo(29)).toMatchObject({ level: 0, percent: 97 });
  expect(levelInfo(30)).toMatchObject({
    level: 1,
    current: { name: 'Finding direction' },
    percent: 0,
  });
  expect(levelInfo(65)).toMatchObject({ level: 1, percent: 70 });
  expect(levelInfo(80)).toMatchObject({
    level: 2,
    current: { name: 'Opportunity seeker' },
    percent: 0,
  });
  expect(levelInfo(125)).toMatchObject({ level: 3, current: { name: 'Planner' }, percent: 0 });
  expect(levelInfo(160)).toMatchObject({
    level: 4,
    current: { name: 'Pathfinder' },
    next: null,
    percent: 100,
  });
  expect(levelInfo(300)).toMatchObject({ level: 4, next: null, percent: 100 });
});

test('note/check/comparison boundaries retain limits and reject forged owners, versions and rewards', () => {
  const base = { initiatingSessionId: 'sess_real', planId: 'f71fac5a-cf8f-45cb-ab5d-36d5b33b2512' };
  const note = { ...base, notes: '日本語 <script>literal</script>\n'.repeat(20), version: 0 };
  expect(noteInput.parse(note)).toEqual(note);
  expect(noteInput.safeParse({ ...note, notes: 'x'.repeat(5000) }).success).toBe(true);
  expect(noteInput.safeParse({ ...note, notes: 'x'.repeat(5001) }).success).toBe(false);
  for (const version of [-1, 0.5, '1', Infinity, NaN, Number.MAX_SAFE_INTEGER])
    expect(noteInput.safeParse({ ...note, version }).success).toBe(false);
  for (const extra of [{ studentId: 'owner' }, { points: 100 }, { state: 'submitted' }])
    expect(noteInput.safeParse({ ...note, ...extra }).success).toBe(false);
  for (const checked of [null, 'true', 1, [], {}])
    expect(checkInput.safeParse({ ...base, key: 'eligibility', checked }).success).toBe(false);
  for (const key of ['__proto__', 'constructor', 'prototype', 'eligibility.other', 'no-check'])
    expect(checkInput.safeParse({ ...base, key, checked: true }).success).toBe(false);
  expect(checkInput.parse({ ...base, key: 'cv', checked: false }).checked).toBe(false);
  const mext = { opportunityId: 'mext', kind: 'scholarship' } as const;
  const tokyo = { opportunityId: 'tokyo-university', kind: 'university' } as const;
  const compare = { initiatingSessionId: 'sess_real', targets: [mext, tokyo] };
  expect(comparisonInput.parse(compare)).toEqual(compare);
  for (const targets of [
    [],
    [mext],
    [mext, { ...mext, kind: 'admission' }],
    [mext, { ...tokyo, kind: 'unknown' }],
    [mext, tokyo, { ...mext, opportunityId: 'two' }, { ...mext, opportunityId: 'three' }],
  ]) {
    expect(comparisonInput.safeParse({ ...compare, targets }).success).toBe(false);
  }
  expect(comparisonInput.safeParse({ ...compare, points: 20 }).success).toBe(false);
});
