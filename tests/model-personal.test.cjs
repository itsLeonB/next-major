'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const NM = require('../src/model.js');

const catalog = [{ id: 'mext', name: 'MEXT Scholarship', country: 'japan', type: 'scholarship', levels: ['S1', 'S2', 'S3'], url: 'https://www.studyinjapan.go.jp/' }];
const fresh = () => NM.normalizeState({}, catalog);
const snapshot = state => JSON.stringify(state);
const roundTrip = state => NM.normalizeState(JSON.parse(snapshot(state)), catalog);

test('V7 and V8 plans migrate to V9 without losing progress, notes, preferences or awards', () => {
  for (const version of [7, 8]) {
    const state = fresh();
    state.version = version;
    state.profile = { name: 'Nadia', degree: 'S2', field: 'Engineering', countries: ['japan', 'indonesia'] };
    NM.savePlan(state, 'mext');
    NM.toggleCheck(state, 'mext', 'eligibility', true);
    NM.setTarget(state, 'mext', '2027-04-01');
    state.plans.mext.notes = 'Original notes <b>kept as text</b>';
    state.settings = { language: 'en', reducedMotion: true };
    state.lastView = 'calendar';
    delete state.customPrograms; delete state.tasks; delete state.events;
    const restored = roundTrip(state);
    assert.equal(restored.version, 9);
    assert.equal(NM.STORAGE_KEY, 'nextmajor_journey_v7');
    assert.deepEqual(restored.profile, state.profile);
    assert.deepEqual(restored.plans, state.plans);
    assert.deepEqual(restored.awards, state.awards);
    assert.deepEqual(restored.settings, state.settings);
    assert.equal(restored.lastView, 'calendar');
    assert.deepEqual(restored.customPrograms, {});
    assert.deepEqual(restored.tasks, []);
    assert.deepEqual(restored.events, []);
  }
});

test('a manually added scholarship survives reload and is usable by the existing preparation journey', () => {
  const state = fresh();
  const program = NM.upsertCustomProgram(state, { name: 'Community scholarship', type: 'scholarship' });
  assert.ok(program.id.startsWith('manual-'));
  assert.equal(program.custom, true);
  assert.equal(program.country, 'international');
  assert.equal(program.url, '');
  assert.deepEqual(program.levels, ['S1', 'S2', 'S3']);
  assert.ok(state.plans[program.id]);
  assert.equal(NM.totalXP(state), 0);
  NM.toggleCheck(state, program.id, 'cv', true);
  state.plans[program.id].notes = 'Ask the local community office.';
  state.plans[program.id].targetDate = '2027-05-01';
  const restored = roundTrip(state);
  assert.deepEqual(restored.customPrograms[program.id], program);
  assert.deepEqual(restored.plans[program.id], state.plans[program.id]);
  assert.equal(NM.activePlans(restored).length, 1);
  assert.match(NM.nextAction(restored, catalog, '2027-01-01').description, /Community scholarship/);
  assert.equal(NM.allPrograms(restored, catalog).length, 2);
  assert.match(NM.toICS(restored, catalog).replace(/\r\n /g, ''), /Community scholarship/);
});

test('editing a manual university preserves checks, notes, targets, submitted status and archive state', () => {
  const state = fresh();
  const added = NM.upsertCustomProgram(state, { name: 'New University', type: 'university', country: 'indonesia', levels: ['S2'], url: 'https://example.edu/admissions' });
  NM.toggleCheck(state, added.id, 'academic', true);
  NM.setTarget(state, added.id, '2027-03-15');
  NM.submitPlan(state, added.id, '2026-01-01');
  state.plans[added.id].notes = 'Transcript sent.';
  state.plans[added.id].archived = true;
  const originalPlan = snapshot(state.plans[added.id]), xp = NM.totalXP(state);
  const edited = NM.upsertCustomProgram(state, { name: 'New University Graduate School', summary: 'My postgraduate option' }, added.id);
  assert.equal(edited.id, added.id);
  assert.equal(edited.type, 'university');
  assert.equal(edited.url, added.url);
  assert.equal(snapshot(state.plans[added.id]), originalPlan);
  assert.equal(NM.totalXP(state), xp);
  assert.deepEqual(roundTrip(state).plans[added.id], state.plans[added.id]);
});

test('custom definitions normalize before plan IDs and cannot replace catalog records or prototypes', () => {
  const raw = JSON.parse('{"customPrograms":{"manual-a":{"name":"Personal A","type":"scholarship"},"mext":{"name":"Catalog hijack","type":"scholarship"},"__proto__":{"name":"Unsafe","type":"university"},"manual-b":{"name":"Bad URL","type":"scholarship","url":"javascript:alert(1)"}},"plans":{"manual-a":{"checks":{"cv":true},"notes":"Retain me"},"mext":{"notes":"Catalog plan"},"manual-b":{}},"tasks":[{"id":"task-a","title":"Follow up","planId":"manual-b"}]}');
  const restored = NM.normalizeState(raw, catalog);
  assert.deepEqual(Object.keys(restored.customPrograms), ['manual-a']);
  assert.equal(restored.plans['manual-a'].checks.cv, true);
  assert.equal(restored.plans['manual-a'].notes, 'Retain me');
  assert.equal(restored.plans.mext.notes, 'Catalog plan');
  assert.equal(Object.hasOwn(restored.plans, 'manual-b'), false);
  assert.equal(Object.getPrototypeOf(restored.customPrograms), Object.prototype);
  assert.equal(restored.tasks[0].planId, '');
  assert.equal(NM.allPrograms(restored, catalog)[0].name, 'MEXT Scholarship');
});

test('standalone and linked tasks support completion, editing, detachment and deletion without XP farming', () => {
  const state = fresh(); NM.savePlan(state, 'mext');
  const alone = NM.upsertTask(state, { title: 'Book IELTS', dueDate: '2027-02-10' });
  const linked = NM.upsertTask(state, { title: 'Ask referee', planId: 'mext', notes: 'Send my CV.' });
  assert.equal(alone.planId, '');
  assert.equal(linked.planId, 'mext');
  assert.notEqual(alone.id, linked.id);
  NM.upsertTask(state, { completed: true }, alone.id);
  NM.upsertTask(state, { completed: false }, alone.id);
  NM.upsertTask(state, { title: 'Ask professor for a reference', dueDate: '2027-02-15' }, linked.id);
  const detached = NM.upsertTask(state, { title: 'Independent work', planId: 'unknown-plan' });
  assert.equal(detached.planId, '');
  assert.equal(NM.totalXP(state), 0);
  assert.deepEqual(roundTrip(state).tasks, state.tasks);
  assert.equal(NM.deleteTask(state, linked.id), true);
  assert.equal(NM.deleteTask(state, linked.id), false);
  assert.equal(state.tasks.some(task => task.id === linked.id), false);
  assert.equal(NM.totalXP(state), 0);
});

test('manual events can be standalone or linked and preserve their identity when dates change', () => {
  const state = fresh();
  const plan = NM.upsertCustomProgram(state, { name: 'Local study grant', type: 'scholarship' });
  const standalone = NM.upsertEvent(state, { title: 'Education fair', date: '2027-01-30', endDate: '2027-02-01', location: 'Jakarta' });
  const linked = NM.upsertEvent(state, { title: 'Interview', date: '2027-02-03', planId: plan.id, notes: 'Bring portfolio.', url: 'https://example.org/interview' });
  assert.equal(standalone.allDay, true);
  assert.equal(standalone.time, '');
  assert.equal(linked.endDate, linked.date);
  assert.equal(linked.planId, plan.id);
  const changed = NM.upsertEvent(state, { date: '2027-02-06', endDate: '2027-02-06', allDay: false, time: '14:00', endTime: '15:30' }, linked.id);
  assert.equal(changed.id, linked.id);
  assert.equal(changed.location, '');
  assert.equal(changed.notes, 'Bring portfolio.');
  assert.deepEqual(roundTrip(state).events, state.events);
  assert.equal(NM.deleteEvent(state, standalone.id), true);
  assert.equal(NM.deleteEvent(state, standalone.id), false);
  assert.equal(NM.totalXP(state), 0);
});

test('invalid titles, dates, links and times reject mutations without changing saved personal data', () => {
  const state = fresh();
  const program = NM.upsertCustomProgram(state, { name: 'Personal opportunity', type: 'scholarship' });
  const task = NM.upsertTask(state, { title: 'Valid task', dueDate: '2027-01-01' });
  const event = NM.upsertEvent(state, { title: 'Valid event', date: '2027-01-01' });
  const before = snapshot(state);
  for (const url of ['javascript:alert(1)', 'data:text/html,hello', '//example.org', 'https://user:pass@example.org/', 'https://example.org/\nattack', 'not a URL']) {
    assert.equal(NM.upsertCustomProgram(state, { url }, program.id), false, url);
    assert.equal(NM.upsertEvent(state, { url }, event.id), false, url);
  }
  assert.equal(NM.upsertCustomProgram(state, { name: '  ' }, program.id), false);
  assert.equal(NM.upsertCustomProgram(state, { type: 'other' }, program.id), false);
  for (const dueDate of ['2027-02-29', '2026-04-31', 'not-a-date', 0, true]) assert.equal(NM.upsertTask(state, { dueDate }, task.id), false);
  assert.equal(NM.upsertTask(state, { title: '' }, task.id), false);
  for (const input of [{ date: '2027-02-29' }, { endDate: '2026-12-31' }, { title: '' }, { allDay: false }, { allDay: false, time: '24:00' }, { allDay: false, time: '09:00', endTime: '08:59' }]) assert.equal(NM.upsertEvent(state, input, event.id), false, JSON.stringify(input));
  for (const id of ['missing', '__proto__', 'constructor']) {
    assert.equal(NM.upsertCustomProgram(state, { name: 'Unsafe' }, id), false);
    assert.equal(NM.upsertTask(state, { title: 'Unsafe' }, id), false);
    assert.equal(NM.upsertEvent(state, { title: 'Unsafe', date: '2027-01-01' }, id), false);
  }
  assert.equal(snapshot(state), before);
});

test('overnight timed events and leap days validate; user HTML stays literal and control characters are stripped', () => {
  const state = fresh();
  const event = NM.upsertEvent(state, { title: 'Workshop <script>alert(1)</script>\nDay two', date: '2028-02-29', endDate: '2028-03-01', allDay: false, time: '23:00', endTime: '01:30', notes: 'Literal <b>notes</b>\u0000 remain', url: 'http://example.org/a?b=1&c=2' });
  assert.ok(event);
  assert.equal(event.title.includes('\n'), false);
  assert.equal(event.title.includes('<script>'), true);
  assert.equal(event.notes.includes('\u0000'), false);
  assert.equal(event.notes.includes('<b>notes</b>'), true);
  assert.deepEqual(roundTrip(state).events, state.events);
});

test('backup normalization deduplicates personal IDs, detaches missing plans and discards malformed entries', () => {
  const raw = {
    tasks: [{ id: 'task-1', title: 'A', planId: 'missing' }, { id: 'task-1', title: 'Duplicate' }, { id: 'task-2', title: 'Bad date', dueDate: '2027-02-30' }, { id: '__proto__', title: 'Unsafe' }, null],
    events: [{ id: 'event-1', title: 'Interview', date: '2027-01-10', planId: 'missing' }, { id: 'event-1', title: 'Duplicate', date: '2027-01-11' }, { id: 'event-2', title: 'Backwards', date: '2027-01-10', endDate: '2027-01-01' }, { id: 'event-3', title: 'Bad URL', date: '2027-01-10', url: 'javascript:alert(1)' }]
  };
  const restored = NM.normalizeState(raw, catalog);
  assert.equal(restored.tasks.length, 1);
  assert.equal(restored.events.length, 1);
  assert.equal(restored.tasks[0].planId, '');
  assert.equal(restored.events[0].planId, '');
  assert.equal(restored.tasks[0].title, 'A');
  assert.deepEqual(roundTrip(restored), restored);
});

test('personal content and collection sizes are bounded without changing original input', () => {
  const raw = { customPrograms: {}, tasks: [], events: [] };
  for (let i = 0; i < 550; i++) {
    raw.customPrograms['manual-' + i] = { type: 'university', name: 'u'.repeat(400), provider: 'p'.repeat(400), summary: 's'.repeat(4000) };
    raw.tasks.push({ id: 'task-' + i, title: 't'.repeat(400), notes: 'n'.repeat(4000) });
    raw.events.push({ id: 'event-' + i, title: 'e'.repeat(400), date: '2027-01-01', location: 'l'.repeat(400), notes: 'n'.repeat(4000) });
  }
  const before = snapshot(raw);
  const state = NM.normalizeState(raw, catalog);
  assert.equal(snapshot(raw), before);
  assert.equal(Object.keys(state.customPrograms).length, NM.LIMITS.customPrograms);
  assert.equal(state.tasks.length, NM.LIMITS.tasks);
  assert.equal(state.events.length, NM.LIMITS.events);
  assert.equal(state.customPrograms['manual-0'].name.length, 180);
  assert.equal(state.customPrograms['manual-0'].provider.length, 200);
  assert.equal(state.customPrograms['manual-0'].summary.length, 2000);
  assert.equal(state.tasks[0].notes.length, 2000);
  assert.equal(state.events[0].location.length, 200);
  assert.equal(NM.upsertCustomProgram(state, { name: 'Extra', type: 'scholarship' }), false);
  assert.equal(NM.upsertTask(state, { title: 'Extra' }), false);
  assert.equal(NM.upsertEvent(state, { title: 'Extra', date: '2027-01-01' }), false);
  assert.ok(NM.upsertTask(state, { title: 'Edited at capacity' }, state.tasks[0].id));
});

test('custom plan ICS notes cannot inject an extra event using lone carriage returns', () => {
  const state = fresh();
  const program = NM.upsertCustomProgram(state, { name: 'Local scholarship', type: 'scholarship' });
  state.plans[program.id].targetDate = '2027-02-01';
  state.plans[program.id].notes = 'Note\rEND:VEVENT\rBEGIN:VEVENT';
  const ics = NM.toICS(state, catalog).replace(/\r\n /g, '');
  assert.equal((ics.match(/^BEGIN:VEVENT$/gm) || []).length, 1);
  assert.ok(ics.includes('Note\\nEND:VEVENT\\nBEGIN:VEVENT'));
});
