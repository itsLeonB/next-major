'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Calendar = require('../src/calendar.js');

function fixture(overrides = {}) {
  const programs = [{
    id: 'japan-scholarship', name: 'Japan scholarship', provider: 'Provider',
    type: 'scholarship', country: 'japan', url: 'https://example.edu/'
  }];
  const state = {
    plans: { 'japan-scholarship': { targetDate: '2028-02-29' } },
    tasks: [],
    events: [{
      id: 'standalone-class', title: 'Language class', date: '2028-02-29',
      endDate: '2028-02-29', planId: '', location: '', notes: '', url: ''
    }]
  };
  const events = [{
    id: 'official-window', programId: 'japan-scholarship', kind: 'official',
    title: { en: 'Applications', id: 'Pendaftaran' },
    note: { en: 'Provider dates', id: 'Tanggal penyelenggara' },
    sourceLabel: { en: 'Provider', id: 'Penyelenggara' },
    sourceUrl: 'https://example.edu/', checkedAt: '2026-12-03',
    start: '2028-02-01', end: '2028-02-29'
  }, {
    id: 'reference-month', programId: 'japan-scholarship', kind: 'reference',
    title: { en: 'Reference', id: 'Referensi' },
    note: { en: 'Planning month', id: 'Bulan perkiraan' },
    sourceLabel: { en: '2026 PDF', id: 'PDF 2026' },
    sourcePage: 2, year: 2026, months: [2]
  }];
  const calls = { headers: [], added: [], downloads: [], renders: 0 };
  const context = {
    state: () => state,
    programs: () => programs,
    rawPrograms: programs,
    events,
    countries: () => ({ japan: { name: 'Jepang', english: 'Japan' } }),
    locale: () => 'en',
    escape: value => String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char])),
    icon: () => '', logo: () => '', majo: () => '',
    isSaved: id => Boolean(state.plans[id]),
    render: () => { calls.renders++; },
    navigate: () => {}, toast: () => {},
    onAddEvent: date => calls.added.push(date),
    download: (...args) => calls.downloads.push(args),
    pageHeaderHTML: heading => {
      calls.headers.push(heading);
      return `<header><h1>${heading.title}</h1>${heading.actions}</header>`;
    },
    ...overrides
  };
  const controller = Calendar.createController(context);
  controller.goToDate('2028-02-29');
  return { controller, state, calls };
}

test('calendar passes its title, Add event action and actual date context to the shared header, with a standalone fallback', () => {
  const { controller, calls } = fixture();
  const html = controller.renderHTML();
  const heading = calls.headers.at(-1);
  assert.equal(heading.title, 'Calendar');
  assert.equal(heading.symbol, 'calendar');
  assert.equal(heading.context[0].label, 'active or upcoming official schedules');
  assert.equal(heading.context[1].value, 2);
  assert.equal(heading.context[1].label, 'personal dates');
  assert.match(heading.actions, /data-action="cal-add-event"/);
  assert.doesNotMatch(html, /calendar-hero|calendar-source-note|calendarSources|Date types &amp; sources|Date types & sources/);

  const fallback = fixture({ pageHeaderHTML: undefined }).controller.renderHTML();
  assert.match(fallback, /class="calendar-header"/);
  assert.match(fallback, /<h1>Calendar<\/h1>/);
  assert.match(fallback, /data-action="cal-add-event"/);
});

test('calendar has one visibly labelled search and a filter button that opens and closes the panel', () => {
  const { controller } = fixture();
  let html = controller.renderHTML();
  assert.equal((html.match(/id="calendarSearch"/g) || []).length, 1);
  assert.match(html, /<label for="calendarSearch">Search the calendar<\/label>/);
  assert.match(html, /id="calendarFilterButton"[^>]+aria-expanded="false"/);
  assert.match(html, /id="calendarFilterPanel" hidden/);

  assert.equal(controller.onAction('cal-filter-toggle', { dataset: {} }), true);
  html = controller.renderHTML();
  assert.match(html, /id="calendarFilterButton"[^>]+aria-expanded="true"/);
  assert.doesNotMatch(html, /id="calendarFilterPanel" hidden/);
  assert.match(html, /<label for="calendarCountry">Destination<\/label>/);

  controller.onAction('cal-filter-toggle', { dataset: {} });
  assert.match(controller.renderHTML(), /id="calendarFilterPanel" hidden/);
});

test('the narrow-layout date picker synchronizes the month, year and Add event date', () => {
  const { controller, calls } = fixture();
  assert.equal(controller.onChange({ id: 'calendarSelectDate', value: '2029-01-15' }), true);
  const html = controller.renderHTML();
  assert.match(html, /id="calendarMonthTitle">January 2029/);
  assert.match(html, /<label for="calendarSelectDate">Choose a date<\/label>/);
  assert.match(html, /id="calendarSelectDate"[^>]+value="2029-01-15"/);
  assert.match(html, /class="calendar-selected-day"/);

  controller.onAction('cal-add-event', { dataset: {} });
  assert.equal(calls.added.at(-1), '2029-01-15');
});

test('an invalid picker date leaves selection intact and clearing it restores the full month', () => {
  const { controller } = fixture();
  controller.onChange({ id: 'calendarSelectDate', value: '2029-01-15' });
  let validityMessage = '', reported = false;
  controller.onChange({
    id: 'calendarSelectDate', value: '2029-02-29',
    setCustomValidity: message => { validityMessage = message; },
    reportValidity: () => { reported = true; }
  });
  assert.equal(validityMessage, 'Choose a valid date.');
  assert.equal(reported, true);
  assert.match(controller.renderHTML(), /value="2029-01-15"/);

  controller.onChange({ id: 'calendarSelectDate', value: '' });
  const html = controller.renderHTML();
  assert.doesNotMatch(html, /class="calendar-selected-day"/);
  assert.match(html, /id="calendarMonthTitle">January 2029/);
});

test('calendar filters wait for Apply, persist through redraw, and Clear restores standalone dates', () => {
  const { controller } = fixture();
  assert.match(controller.renderHTML(), /Language class/);
  controller.onAction('cal-filter-toggle', { dataset: {} });
  controller.onChange({ id: 'calendarCountry', value: 'japan' });
  let html = controller.renderHTML();
  assert.match(html, /Language class/, 'draft changes must not filter results');
  assert.doesNotMatch(html, /id="calendarFilterPanel" hidden/);

  const nativeFormData = globalThis.FormData;
  globalThis.FormData = class {
    constructor(form) { this.fields = form.fields; }
    get(name) { return this.fields[name] ?? null; }
  };
  try {
    let prevented = false;
    assert.equal(controller.onSubmit({ target: { id: 'calendarFilterPanel', fields: { country: 'japan', saved: 'on' } }, preventDefault() { prevented = true; } }), true);
    assert.equal(prevented, true);
  } finally {
    globalThis.FormData = nativeFormData;
  }
  html = controller.renderHTML();
  assert.match(html, /aria-label="Remove filter Japan"/);
  assert.match(html, /aria-label="Remove saved opportunities filter"/);
  assert.match(html, /id="calendarFilterPanel" hidden/);
  assert.doesNotMatch(html, /Language class/);
  controller.onAction('cal-filter-toggle', { dataset: {} });
  assert.match(controller.renderHTML(), /value="japan" selected/);
  controller.onAction('cal-remove-filter', { dataset: { filter: 'saved' } });
  assert.doesNotMatch(controller.renderHTML(), /aria-label="Remove saved opportunities filter"/);
  assert.match(controller.renderHTML(), /aria-label="Remove filter Japan"/);
  controller.onChange({ id: 'calendarSearch', value: 'Language' });
  controller.onAction('cal-kind', { dataset: { kind: 'personal' } });
  controller.onAction('cal-reset', { dataset: {} });
  html = controller.renderHTML();
  assert.doesNotMatch(html, /aria-label="Remove filter Japan"/);
  assert.match(html, /id="calendarKind-all"[^>]+aria-pressed="true"/);
  assert.match(html, /Language class/);
  assert.match(html, /Japan scholarship/);
  assert.match(html, /id="calendarSearch" value=""/);
  assert.doesNotMatch(html, /id="calendarSaved" checked/);
});

test('the redesigned monthly export still contains exact official and personal dates but no PDF deadlines', () => {
  const { controller, calls } = fixture();
  controller.onAction('cal-export', { dataset: {} });
  const [filename, ics, type] = calls.downloads.at(-1);
  assert.equal(filename, 'NextMajor_Calendar_2028-02.ics');
  assert.equal(type, 'text/calendar;charset=utf-8');
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.match(ics, /DTSTART;VALUE=DATE:20280229/);
  assert.match(ics, /SUMMARY:Official schedule: Japan scholarship/);
  assert.match(ics, /SUMMARY:Personal target: Japan scholarship/);
  assert.match(ics, /SUMMARY:Personal event: Language class/);
  assert.doesNotMatch(ics, /reference-month/);

  controller.goToDate('2026-02-01');
  controller.onAction('cal-kind', { dataset: { kind: 'official' } });
  const published = controller.renderHTML();
  assert.doesNotMatch(published, /data-kind="reference"/);
  assert.match(published, /class="calendar-agenda"[\s\S]+data-calendar-event="reference-month"/);
  controller.onAction('cal-export', { dataset: {} });
  assert.equal(calls.downloads.length, 1, 'a month reference must not become an exported deadline');
});

test('removing a calendar action trigger restores keyboard focus to the month heading', () => {
  const { controller } = fixture();
  let focused = false;
  const heading = { id: 'calendarMonthTitle', focus: () => { focused = true; } };
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      activeElement: { id: '', dataset: { action: 'cal-clear-day' } },
      getElementById: id => id === 'calendarMonthTitle' ? heading : null,
      querySelectorAll: () => []
    }
  });
  try {
    controller.onAction('cal-clear-day', { dataset: {} });
    assert.equal(focused, true);
    assert.equal(heading.tabIndex, -1);
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  }
});

test('a far-right source choice remains visible and focused after calendar redraw, while other changes retain strip position', () => {
  let strip = { scrollLeft: 40, getBoundingClientRect: () => ({ left: 0, right: 220 }) };
  let focusOptions;
  const personal = {
    id: 'calendarKind-personal', dataset: { action: 'cal-kind', kind: 'personal' },
    getBoundingClientRect: () => ({ left: 348 - strip.scrollLeft, right: 430 - strip.scrollLeft }),
    focus: options => { focusOptions = options; doc.activeElement = personal; }
  };
  const filter = { id: 'calendarFilterButton', dataset: { action: 'cal-filter-toggle' }, focus: options => { focusOptions = options; doc.activeElement = filter; } };
  const doc = {
    activeElement: personal,
    getElementById: id => id === 'calendarKindStrip' ? strip : id === personal.id ? personal : id === filter.id ? filter : null,
    querySelectorAll: () => []
  };
  const { controller } = fixture({ render: () => { strip = { scrollLeft: 0, getBoundingClientRect: () => ({ left: 0, right: 220 }) }; } });
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: doc });
  try {
    controller.onAction('cal-kind', { dataset: { kind: 'personal' } });
    assert.equal(strip.scrollLeft, 214);
    assert.equal(doc.activeElement, personal);
    assert.deepEqual(focusOptions, { preventScroll: true });
    assert.match(controller.renderHTML(), /id="calendarKind-personal"[^>]+aria-pressed="true"/);
    assert.doesNotMatch(controller.renderHTML(), /class="text-link calendar-reset"/, 'All already resets a source-only choice without an extra toolbar row');
    controller.onChange({ id: 'calendarSearch', value: 'Language' });
    assert.match(controller.renderHTML(), /class="text-link calendar-reset"/, 'a text filter still has a visible reset action');
    controller.onAction('cal-filter-toggle', { dataset: {} });
    assert.equal(strip.scrollLeft, 214, 'opening filters must retain the selected side of the strip');
    assert.equal(doc.activeElement, filter);
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
  }
});
