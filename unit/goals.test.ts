import { test, expect } from 'bun:test';
import { profileInput, preferencesInput, profileComplete, nextStep, preferenceScore, preferenceReasons, type JourneyPlan } from '../src/features/goals/goals';
import { emptyChecks } from '../src/features/plans/preparation';

test('Home follows one active Plan, uses real preparation checks, and ignores archived Plans', () => {
  const goals = { degree: 'S2' as const, field: 'Teknologi & data' };
  const plan: JourneyPlan = { id: 'one', archived: false, state: 'saved', checks: { ...emptyChecks }, source: { name: 'MEXT' } };
  expect(nextStep({ degree: '', field: '' }, [], '2026-07-01').kind).toBe('profile');
  expect(nextStep(goals, [], '2026-07-01').kind).toBe('explore');
  expect(nextStep(goals, [plan], '2026-07-01').kind).toBe('requirements');
  plan.checks.eligibility = true;
  expect(nextStep(goals, [plan], '2026-07-01').kind).toBe('preparation');
  plan.checks = { eligibility: true, cv: true, academic: true, statement: true, reference: true };
  expect(nextStep(goals, [plan], '2026-07-01').kind).toBe('target');
  plan.targetDate = '2026-08-01';
  expect(nextStep(goals, [plan], '2026-07-01').kind).toBe('submit');
  const overdue = { ...plan, id: 'old', targetDate: '2026-06-30' };
  expect(nextStep(goals, [plan, overdue], '2026-07-01')).toMatchObject({ kind: 'overdue', plan: { id: 'old' } });
  plan.state = 'submitted';
  expect(nextStep(goals, [plan], '2026-07-01').kind).toBe('submitted');
  plan.archived = true;
  expect(nextStep(goals, [plan], '2026-07-01').kind).toBe('explore');
  expect(preferenceScore({ countryID: 'japan', levels: ['S2'] }, { degree: 'S2', countries: ['japan'] })).toBe(2);
  expect(preferenceScore({ countryID: 'canada', levels: ['S1'] }, { degree: 'S2', countries: ['japan'] })).toBe(0);
  expect(preferenceReasons({ countryID: 'japan', levels: ['S2'] }, { degree: 'S2', countries: ['japan'] }, 'en')).toEqual(['Degree level Master’s', 'Your preferred destination']);
  expect(preferenceReasons({ countryID: 'japan', levels: ['S2'] }, { degree: 'S2', countries: ['japan'] }, 'id')).toEqual(['Jenjang S2', 'Negara pilihanmu']);
});

const profile = { initiatingSessionId: 'sess_real', version: 0, name: ' Maya 日本語 ', degree: 'S2' as const, field: 'Teknologi & data', countries: ['japan', 'canada'] };
test('study goals retain legacy limits, partial goals and supported destinations without trusting owners or rewards', () => {
  expect(profileInput.parse(profile)).toMatchObject({ name: 'Maya 日本語', degree: 'S2', countries: ['japan', 'canada'] });
  expect(profileComplete(profile)).toBe(true);
  expect(profileComplete({ degree: '', field: profile.field })).toBe(false);
  expect(profileInput.safeParse({ ...profile, name: 'x'.repeat(60), field: 'x'.repeat(100), degree: '' }).success).toBe(true);
  for (const change of [{ name: '' }, { name: '   ' }, { name: 'x'.repeat(61) }, { field: 'x'.repeat(101) }, { degree: 'S4' }, { countries: ['unknown'] }, { countries: ['japan', 'japan'] }, { studentId: 'other' }, { points: 30 }, { version: -1 }]) expect(profileInput.safeParse({ ...profile, ...change }).success).toBe(false);
  expect(preferencesInput.parse({ initiatingSessionId: 'sess_real', version: 0, language: 'id', reducedMotion: true })).toMatchObject({ language: 'id', reducedMotion: true });
  for (const change of [{ language: 'xx' }, { reducedMotion: 'false' }, { studentId: 'other' }]) expect(preferencesInput.safeParse({ initiatingSessionId: 'sess_real', version: 0, language: 'en', reducedMotion: false, ...change }).success).toBe(false);
});
