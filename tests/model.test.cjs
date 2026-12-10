'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const NM = require('../src/model.js');

const programs = [
  { id: 'mext', name: 'MEXT Scholarship', type: 'scholarship', country: 'japan', levels: ['S1', 'S2', 'S3'], url: 'https://www.studyinjapan.go.jp/' },
  { id: 'tokyo', name: 'The University of Tokyo', type: 'university', country: 'japan', levels: ['S1', 'S2', 'S3'], url: 'https://www.u-tokyo.ac.jp/' },
  { id: 'australia-awards', name: 'Australia Awards', type: 'scholarship', country: 'australia', levels: ['S2', 'S3'], url: 'https://www.dfat.gov.au/' }
];
const fresh = () => NM.normalizeState(null, programs);
const unfolding = text => text.replace(/\r\n[ \t]/g, '');
const uid = text => unfolding(text).match(/^UID:(.+)$/m)?.[1].trim();

test('malformed roots recover into a usable empty state', () => {
  for (const raw of [null, undefined, false, 42, 'broken', [], ['x']]) {
    const state = NM.normalizeState(raw, programs);
    assert.equal(state.version, 9);
    assert.equal(NM.totalXP(state), 0);
    assert.deepEqual(NM.activePlans(state), []);
    assert.equal(NM.profileComplete(state), false);
    assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'profile');
  }
});

test('normalization repairs corrupted nested fields without elevating progress', () => {
  const raw = {
    profile: { name: 123, degree: 'Doctor', field: '  Engineering  ', countries: ['japan', 'japan', 'unknown', null, 'australia'] },
    plans: {
      mext: { checks: null, targetDate: '2026-02-30', stage: 'submitted', submittedAt: 'bad', notes: {} },
      tokyo: { checks: { cv: 'true', academic: 1, statement: true }, archived: 'true' },
      'not-in-catalog': { checks: { eligibility: true } },
      'australia-awards': null
    },
    awards: { bad: { points: -5 }, string: { points: '50' }, giant: { points: 1000 }, correct: { points: 25, label: 'Verified' } },
    compared: 'true', settings: null, lastView: 'untrusted'
  };
  const state = NM.normalizeState(raw, programs);
  assert.equal(state.profile.name, '');
  assert.equal(state.profile.degree, '');
  assert.equal(state.profile.field, 'Engineering');
  assert.deepEqual(state.profile.countries, ['japan', 'australia']);
  assert.deepEqual(Object.keys(state.plans).sort(), ['mext', 'tokyo']);
  assert.deepEqual(state.plans.mext.checks, Object.fromEntries(NM.CHECKS.map(k => [k, false])));
  assert.equal(state.plans.mext.targetDate, '');
  assert.equal(state.plans.mext.stage, 'saved');
  assert.equal(state.plans.mext.notes, '');
  assert.equal(state.plans.tokyo.checks.cv, false);
  assert.equal(state.plans.tokyo.checks.academic, false);
  assert.equal(state.plans.tokyo.checks.statement, true);
  assert.equal(state.plans.tokyo.archived, false);
  assert.equal(state.compared, false);
  assert.equal(state.settings.reducedMotion, false);
  assert.equal(state.lastView, 'home');
  assert.equal(NM.totalXP(state), 25);
});

test('normalization bounds text and does not mutate the source object', () => {
  const raw = { profile: { name: 'n'.repeat(100), degree: 'S2', field: 'f'.repeat(200) }, plans: { mext: { notes: 'x'.repeat(6000) } } };
  const before = JSON.stringify(raw);
  const state = NM.normalizeState(raw, programs);
  assert.equal(state.profile.name.length, 60);
  assert.equal(state.profile.field.length, 100);
  assert.equal(state.plans.mext.notes.length, 5000);
  assert.equal(JSON.stringify(raw), before);
  assert.equal(NM.profileComplete(state), true);
});

test('missing settings and checklists normalize to boolean false', () => {
  const state = NM.normalizeState({ plans: { mext: {} } }, programs);
  assert.equal(state.settings.reducedMotion, false);
  for (const value of Object.values(state.plans.mext.checks)) assert.equal(value, false);
});

test('scholarships and universities share the same saved-plan count', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  NM.savePlan(state, 'tokyo');
  assert.deepEqual(NM.activePlans(state).map(p => p.id).sort(), ['mext', 'tokyo']);
  state.plans.mext.archived = true;
  assert.deepEqual(NM.activePlans(state).map(p => p.id), ['tokyo']);
});

test('restoring a plan preserves tasks, notes, target and earned XP', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  NM.toggleCheck(state, 'mext', 'eligibility', true);
  NM.setTarget(state, 'mext', '2027-01-10');
  state.plans.mext.notes = 'Confirm language requirements.';
  const xp = NM.totalXP(state);
  state.plans.mext.archived = true;
  const restored = NM.savePlan(state, 'mext');
  assert.equal(restored.archived, false);
  assert.equal(restored.checks.eligibility, true);
  assert.equal(restored.targetDate, '2027-01-10');
  assert.equal(restored.notes, 'Confirm language requirements.');
  assert.equal(NM.totalXP(state), xp);
  assert.equal(NM.activePlans(state).length, 1);
});

test('award identifiers are one-time even when repeated with a larger value', () => {
  const state = fresh();
  assert.equal(NM.award(state, 'profile', 30, 'Direction saved'), true);
  assert.equal(NM.award(state, 'profile', 100, 'Repeated'), false);
  assert.equal(NM.totalXP(state), 30);
  for (const value of [0, -1, 0.5, 101, Infinity, NaN, '50']) {
    assert.equal(NM.award(state, 'invalid-' + String(value), value, 'Invalid'), false);
  }
  assert.equal(NM.totalXP(state), 30);
});

test('checking, undoing and rechecking cannot farm XP', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  for (const key of NM.CHECKS) NM.toggleCheck(state, 'mext', key, true);
  const earned = NM.totalXP(state);
  assert.equal(NM.ready(state.plans.mext), true);
  assert.equal(NM.completedChecks(state.plans.mext), 5);
  assert.equal(NM.milestones(state)[2], true);
  NM.toggleCheck(state, 'mext', 'cv', false);
  assert.equal(NM.ready(state.plans.mext), false);
  assert.equal(NM.milestones(state)[2], false);
  assert.equal(NM.totalXP(state), earned);
  for (let i = 0; i < 5; i++) {
    NM.toggleCheck(state, 'mext', 'cv', true);
    NM.toggleCheck(state, 'mext', 'cv', false);
  }
  assert.equal(NM.totalXP(state), earned);
});

test('non-boolean checklist values cannot earn a reward', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  for (const value of ['false', 'true', 1, {}]) {
    NM.toggleCheck(state, 'mext', 'cv', value);
    assert.equal(state.plans.mext.checks.cv, false);
    assert.equal(NM.totalXP(state), 0);
  }
});

test('unsafe property names cannot affect object prototypes', () => {
  const state = fresh();
  const original = Object.getPrototypeOf(state.awards);
  assert.equal(NM.award(state, '__proto__', 25, 'Unsafe'), false);
  assert.equal(Object.getPrototypeOf(state.awards), original);
  assert.equal(NM.totalXP(state), 0);
});

test('inherited names cannot masquerade as saved plans', () => {
  const state = fresh();
  try {
    assert.equal(NM.savePlan(state, 'constructor'), false);
    assert.equal(NM.savePlan(state, 'prototype'), false);
    assert.equal(NM.activePlans(state).length, 0);
  } finally {
    delete Object.archived;
  }
});

test('normalizing prototype-related award keys does not change prototypes', () => {
  const raw = JSON.parse('{"awards":{"__proto__":{"points":25,"label":"unsafe"}}}');
  const state = NM.normalizeState(raw, programs);
  assert.equal(Object.getPrototypeOf(state.awards), Object.prototype);
  assert.equal(Object.hasOwn(state.awards, '__proto__'), false);
  assert.equal(NM.totalXP(state), 0);
});

test('all plan mutations reject inherited and unknown plan identifiers', () => {
  const state = fresh();
  const before = JSON.stringify(state);
  for (const id of ['constructor', '__proto__', 'toString', 'missing']) {
    assert.equal(NM.toggleCheck(state, id, 'cv', true), false, id);
    assert.equal(NM.setTarget(state, id, '2027-01-10'), false, id);
    assert.equal(NM.submitPlan(state, id, '2026-11-30'), false, id);
  }
  assert.equal(JSON.stringify(state), before);
  assert.equal(Object.hasOwn(Object, 'targetDate'), false);
  assert.equal(Object.hasOwn(Object, 'submittedAt'), false);
});

test('imported future submissions revert to an appropriate preparation state', () => {
  const state = NM.normalizeState({ plans: {
    mext: { stage: 'submitted', submittedAt: '2200-12-31', checks: {} },
    tokyo: { stage: 'submitted', submittedAt: '2200-12-31', checks: { cv: true } }
  } }, programs);
  assert.equal(state.plans.mext.stage, 'saved');
  assert.equal(state.plans.tokyo.stage, 'preparing');
  assert.equal(state.plans.mext.submittedAt, '');
  assert.equal(state.plans.tokyo.submittedAt, '');
  assert.equal(NM.milestones(state)[3], false);
});

test('calendar dates follow real month lengths and leap-year rules', () => {
  for (const date of ['2026-12-03', '2028-02-29', '2000-02-29', '2027-12-31']) assert.equal(NM.isValidDate(date), true, date);
  for (const date of ['', null, 20261203, '2026-2-03', '2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-01', '2026-01-00', '2026-12-03T00:00:00Z', '1899-01-01', '2201-01-01']) assert.equal(NM.isValidDate(date), false, String(date));
});

test('invalid target preserves a prior valid target; clear and reschedule cannot farm XP', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  assert.equal(NM.setTarget(state, 'mext', '2027-01-10'), true);
  assert.equal(NM.setTarget(state, 'mext', '2027-02-30'), false);
  assert.equal(state.plans.mext.targetDate, '2027-01-10');
  assert.equal(NM.setTarget(state, 'mext', ''), true);
  assert.equal(NM.setTarget(state, 'mext', '2027-03-10'), true);
  assert.equal(NM.totalXP(state), 15);
  assert.equal(NM.setTarget(state, 'unknown', '2027-03-10'), false);
});

test('an overdue active target remains the next action and can be recovered', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  NM.savePlan(state, 'tokyo');
  NM.setTarget(state, 'mext', '2026-11-30');
  NM.setTarget(state, 'tokyo', '2027-01-20');
  assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'overdue');
  assert.equal(NM.nextAction(state, programs, '2026-12-03').id, 'mext');
  NM.setTarget(state, 'mext', '2027-01-05');
  assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'plan');
});

test('a target due today is not overdue; archived plans do not drive the next action', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  NM.setTarget(state, 'mext', '2026-12-03');
  assert.notEqual(NM.nextAction(state, programs, '2026-12-03').kind, 'overdue');
  state.plans.mext.archived = true;
  assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'profile');
});

test('actual external submission may be recorded without completing a generic checklist', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  assert.equal(NM.ready(state.plans.mext), false);
  assert.equal(NM.submitPlan(state, 'mext', '2026-11-30'), true);
  assert.equal(state.plans.mext.stage, 'submitted');
  assert.equal(state.plans.mext.submittedAt, '2026-11-30');
  assert.equal(NM.totalXP(state), 50);
  assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'submitted');
  assert.equal(NM.submitPlan(state, 'mext', '2026-12-01'), true);
  assert.equal(NM.totalXP(state), 50);
});

test('a submission record does not falsely complete requirement or readiness badges', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  NM.submitPlan(state, 'mext', '2026-11-30');
  assert.deepEqual(NM.milestones(state), [false, false, false, true]);
  NM.toggleCheck(state, 'mext', 'eligibility', true);
  assert.deepEqual(NM.milestones(state), [false, true, false, true]);
  for (const key of NM.CHECKS) NM.toggleCheck(state, 'mext', key, true);
  assert.deepEqual(NM.milestones(state), [false, true, true, true]);
});

test('all submitted plans show completion, while a remaining plan stays actionable', () => {
  const state = fresh();
  for (const id of ['mext', 'tokyo']) NM.savePlan(state, id);
  NM.submitPlan(state, 'mext', '2026-11-30');
  assert.equal(NM.nextAction(state, programs, '2026-12-03').id, 'tokyo');
  NM.submitPlan(state, 'tokyo', '2026-11-30');
  assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'submitted');
  assert.equal(NM.milestones(state)[3], true);
});

test('future and invalid submission dates cannot mark an application as sent', () => {
  const state = fresh();
  NM.savePlan(state, 'mext');
  assert.equal(NM.submitPlan(state, 'mext', '2026-02-30'), false);
  assert.equal(NM.submitPlan(state, 'mext', '2200-12-31'), false);
  assert.equal(state.plans.mext.stage, 'saved');
  assert.equal(NM.totalXP(state), 0);
});

test('the highest level is reachable through one legitimate real-program path', () => {
  const state = fresh();
  state.profile = { name: 'Ayu', degree: 'S2', field: 'Engineering', countries: ['japan'] };
  assert.equal(NM.profileComplete(state), true);
  NM.award(state, 'profile', 30, 'Arah studi tersimpan');
  NM.savePlan(state, 'mext');
  for (const key of NM.CHECKS) NM.toggleCheck(state, 'mext', key, true);
  NM.setTarget(state, 'mext', '2026-11-30');
  NM.submitPlan(state, 'mext', '2026-11-30');
  assert.equal(NM.totalXP(state), 160);
  assert.ok(NM.totalXP(state) >= NM.LEVELS.at(-1).xp);
  assert.deepEqual(NM.milestones(state), [true, true, true, true]);
  assert.equal(NM.nextAction(state, programs, '2026-12-03').kind, 'submitted');
});

test('calendar exports only active unsubmitted plans with personal targets', () => {
  const state = fresh();
  for (const p of programs) { NM.savePlan(state, p.id); NM.setTarget(state, p.id, '2027-01-10'); }
  state.plans.tokyo.archived = true;
  NM.submitPlan(state, 'australia-awards', '2026-11-30');
  const ics = NM.toICS(state, programs, new Date('2026-12-03T12:34:56Z'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.match(ics, /nextmajor-mext/);
  assert.doesNotMatch(ics, /nextmajor-tokyo/);
  assert.doesNotMatch(ics, /nextmajor-australia-awards/);
  assert.match(ics, /DTSTAMP:20261203T123456Z/);
});

test('all-day calendar events have exclusive next-day ends at month and year boundaries', () => {
  for (const [start, end] of [['2027-12-31', '20280101'], ['2028-02-29', '20280301'], ['2026-04-30', '20260501']]) {
    const state = fresh(); NM.savePlan(state, 'mext'); NM.setTarget(state, 'mext', start);
    const ics = NM.toICS(state, programs, new Date('2026-12-03T12:00:00Z'));
    assert.match(ics, new RegExp('DTSTART;VALUE=DATE:' + start.replaceAll('-', '')));
    assert.match(ics, new RegExp('DTEND;VALUE=DATE:' + end));
  }
});

test('calendar text is escaped, line-folded by byte count and uses CRLF', () => {
  const state = fresh(); NM.savePlan(state, 'mext'); NM.setTarget(state, 'mext', '2027-01-10');
  state.plans.mext.notes = '日本語 🌸 '.repeat(30) + '\nOne, two; path\\file\nEND:VEVENT\nBEGIN:VEVENT';
  const ics = NM.toICS(state, programs, new Date('2026-12-03T12:00:00Z'));
  const text = unfolding(ics);
  assert.match(text, /One\\, two\\; path\\\\file/);
  assert.ok(text.includes('\\nEND:VEVENT\\nBEGIN:VEVENT'));
  assert.equal((ics.match(/^BEGIN:VEVENT$/gm) || []).length, 1);
  assert.equal((ics.match(/^END:VEVENT$/gm) || []).length, 1);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75);
  assert.equal(ics.replaceAll('\r\n', '').includes('\n'), false);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('repeated calendar exports retain the same event identity', () => {
  const state = fresh(); NM.savePlan(state, 'mext'); NM.setTarget(state, 'mext', '2027-01-10');
  const a = NM.toICS(state, programs, new Date('2026-12-03T12:00:00Z'));
  const b = NM.toICS(state, programs, new Date('2026-12-04T12:00:00Z'));
  assert.ok(uid(a)); assert.equal(uid(a), uid(b));
});

test('normalized state round-trips through JSON with progress and awards intact', () => {
  const state = fresh();
  state.profile = { name: 'Ayu', degree: 'S2', field: 'Engineering', countries: ['japan'] };
  NM.savePlan(state, 'mext'); NM.toggleCheck(state, 'mext', 'eligibility', true); NM.setTarget(state, 'mext', '2027-01-10');
  state.plans.mext.notes = '<script>alert("literal note")</script>';
  state.settings.reducedMotion = true;
  const restored = NM.normalizeState(JSON.parse(JSON.stringify(state)), programs);
  assert.equal(NM.totalXP(restored), NM.totalXP(state));
  assert.deepEqual(NM.activePlans(restored), NM.activePlans(state));
  assert.equal(restored.settings.reducedMotion, true);
  assert.equal(restored.plans.mext.notes, state.plans.mext.notes);
});

test('V7 plans migrate in place with Indonesian default and unchanged notes', () => {
  const old=NM.defaultState();old.version=7;delete old.settings.language;
  old.profile={name:'Raka',degree:'S2',field:'Teknologi & data',countries:['japan','indonesia','usa']};
  NM.savePlan(old,'mext');old.plans.mext.notes='Keep my English notes: <b>literal</b>';
  NM.toggleCheck(old,'mext','cv',true);
  const migrated=NM.normalizeState(old,programs);
  assert.equal(migrated.version,9);assert.equal(migrated.settings.language,'id');
  assert.equal(migrated.plans.mext.notes,old.plans.mext.notes);
  assert.deepEqual(migrated.profile.countries,['japan','indonesia','usa']);
  assert.equal(NM.totalXP(migrated),10);
});

test('language and calendar route persist while unknown languages recover safely', () => {
  const raw=NM.defaultState();raw.settings.language='en';raw.lastView='calendar';
  const restored=NM.normalizeState(JSON.parse(JSON.stringify(raw)),programs);
  assert.equal(restored.settings.language,'en');assert.equal(restored.lastView,'calendar');
  raw.settings.language='<script>';assert.equal(NM.normalizeState(raw,programs).settings.language,'id');
});

test('English personal-target export translates metadata and preserves user notes', () => {
  const state=NM.defaultState();state.settings.language='en';NM.savePlan(state,'mext');NM.setTarget(state,'mext','2027-02-01');state.plans.mext.notes='Catatan pribadi tidak diterjemahkan';
  const calendar=NM.toICS(state,programs,new Date('2026-12-03T12:00:00Z')).replace(/\r\n /g,'');
  assert.match(calendar,/X-WR-CALNAME:NextMajor personal targets/);
  assert.match(calendar,/SUMMARY:Personal target: MEXT/);
  assert.match(calendar,/not an official deadline/);
  assert.match(calendar,/Catatan pribadi tidak diterjemahkan/);
});
