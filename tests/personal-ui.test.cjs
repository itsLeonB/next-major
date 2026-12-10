'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const NM = require('../src/model.js');
const NMCalendar = require('../src/calendar.js');
const NMI18N = require('../src/i18n.js');

// Execute the production application and its real delegated event handlers.
// This tests render output and state transitions; native browser behavior is
// covered separately by the browser QA pass, not by these lightweight stubs.
function harness(language = 'en') {
  const nodes = new Map(), documentListeners = {}, windowListeners = {}, saved = new Map();
  const node = id => {
    if (nodes.has(id)) return nodes.get(id);
    const listeners = {}, attributes = new Map();
    const value = {
      id, innerHTML: '', textContent: '', value: '', dataset: {}, style: { setProperty() {} }, hidden: false, open: false,
      listeners, children: [], replacements: [], isConnected: true, classList: { toggle() {}, add() {}, remove() {} },
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      focus() { sandbox.document.activeElement = this; },
      setAttribute(name, value) { attributes.set(name, String(value)); },
      removeAttribute(name) { attributes.delete(name); },
      getAttribute(name) { return attributes.get(name) ?? null; },
      querySelectorAll() { return []; }, querySelector() { return null; },
      getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 100 }; },
      getClientRects() { return [1]; }, scrollIntoView() {}, appendChild(child) { this.children.push(child); },
      replaceChildren(child) { this.innerHTML = child?.innerHTML || ''; this.children = child ? [child] : []; this.replacements.push(child); },
      showModal() { this.open = true; }, close() { this.open = false; },
      remove() { this.isConnected = false; }, click() {}
    };
    nodes.set(id, value); return value;
  };
  const programs = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/programs.json')));
  const countries = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/countries.json')));
  const sandbox = {
    NM, NMCalendar, NMI18N, PROGRAMS: programs, COUNTRY_DATA: countries, CALENDAR_EVENTS: [], SUPPORT_CONFIG: {},
    ASSETS: { countries: { japan: 'x', indonesia: 'x', global: 'x' }, logos: {} },
    localStorage: { getItem(key) { return saved.get(key) || null; }, setItem(key, value) { saved.set(key, value); } },
    location: { hash: '', protocol: 'file:', origin: 'null', pathname: '/NextMajor.html' },
    history: { pushState(_state, _title, hash) { sandbox.location.hash = hash; } },
    navigator: {},
    document: {
      getElementById: node, querySelectorAll() { return []; }, querySelector() { return null; },
      addEventListener(type, fn) { (documentListeners[type] ||= []).push(fn); },
      createElement(tag) { return node('generated-' + nodes.size + '-' + tag); },
      body: node('body'), documentElement: node('documentElement'), activeElement: null
    },
    window: { scrollY: 0, scrollTo() {}, addEventListener(type, fn) { (windowListeners[type] ||= []).push(fn); } },
    Intl, Date, Set, Map, Proxy, URL, TextEncoder, console,
    FormData: class {
      constructor(form) {
        this.entries = Object.entries(form.fields || {}).flatMap(([key, value]) =>
          Array.isArray(value) ? value.map(item => [key, item]) : [[key, value]]);
      }
      get(name) { return this.entries.find(([key]) => key === name)?.[1] ?? null; }
      getAll(name) { return this.entries.filter(([key]) => key === name).map(([, value]) => value); }
      [Symbol.iterator]() { return this.entries[Symbol.iterator](); }
    },
    setTimeout() { return 1; }, clearTimeout() {}, matchMedia() { return { matches: false }; },
    majoSVG() { return '<svg><title>Majo membaca buku</title></svg>'; }
  };
  sandbox.globalThis = sandbox;
  let source = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8')
    .replace('/*PERSONAL_UI*/', fs.readFileSync(path.join(ROOT, 'src/personal-ui.js'), 'utf8'))
    .replace('/*ACCOUNT_UI*/', fs.readFileSync(path.join(ROOT, 'src/account-ui.js'), 'utf8'));
  source = source.replace(/\}\)\(\);\s*$/, `globalThis.TEST={get state(){return state;},get pendingImport(){return pendingImport;},get view(){return view;},get dialogType(){return dialogType;},get currentPlan(){return currentPlan;},onAction,personalAction,personalInput,personalChange,handlePersonalSubmit,plansHTML,cardHTML,planCardHTML,detailDialog,planDialog,addPlanDialog,personalProgramDialog,personalTaskDialog,personalEventDialog,personalSource,personalTasksHTML,supportHTML,program,navigate,render};})();`);
  vm.runInNewContext(source, sandbox);
  sandbox.TEST.state.settings.language = language;
  const submit = (id, fields, dataset = {}) => {
    const form = { id, fields, dataset, querySelectorAll() { return []; } };
    let prevented = false;
    const event = { target: form, preventDefault() { prevented = true; } };
    for (const fn of documentListeners.submit || []) fn(event);
    assert.equal(prevented, true, `${id} must be handled without native submission`);
  };
  const action = (name, dataset = {}) => sandbox.TEST.onAction(name, { dataset });
  return { ...sandbox.TEST, api: sandbox.TEST, sandbox, node, saved, programs, documentListeners, windowListeners, action, submit };
}

const programFields = (values = {}) => ({ name: 'Community study scholarship', type: 'scholarship', provider: '', country: 'international', degree: '', url: '', targetDate: '', notes: '', ...values });
const taskFields = (values = {}) => ({ title: 'Book a language test', dueDate: '', planId: '', notes: '', ...values });
const eventFields = (values = {}) => ({ title: 'Education fair', date: '2027-03-05', endDate: '', planId: '', location: '', notes: '', url: '', ...values });

test('production Add actions open their translated forms and selected calendar date is retained', () => {
  const h = harness();
  h.action('add-plan');
  assert.match(h.node('modal').innerHTML, /Find in the catalog/);
  assert.match(h.node('modal').innerHTML, /Add your own opportunity/);
  assert.match(h.node('modal').innerHTML, /Create a personal task/);
  for (const [action, form] of [['personal-program', 'personalProgramForm'], ['personal-task', 'personalTaskForm'], ['personal-event', 'personalEventForm']]) {
    h.action(action, { date: '2027-05-14' });
    assert.match(h.node('modal').innerHTML, new RegExp(`id="${form}"`));
    assert.match(h.node('modal').innerHTML, new RegExp(`type="submit" form="${form}"`));
    assert.doesNotMatch(h.node('modal').innerHTML, /Simpan rencana|Simpan tugas|Simpan acara|Nama beasiswa|Nama tugas|Nama acara/);
  }
  assert.match(h.node('modal').innerHTML, /id="personalEventDate"[^>]*value="2027-05-14"/);
});

test('a custom opportunity with no URL can be created, rendered, edited, opened and reloaded safely', () => {
  const h = harness();
  const name = 'Local grant <img src=x onerror=alert(1)> & "friends"';
  h.submit('personalProgramForm', programFields({ name, notes: 'Keep <b>my</b> notes.' }));
  const id = Object.keys(h.api.state.customPrograms)[0];
  assert.ok(id);
  assert.equal(h.api.state.customPrograms[id].url, '');
  assert.equal(h.api.state.plans[id].notes, 'Keep <b>my</b> notes.');
  assert.match(h.node('modal').innerHTML, /No source link yet/);
  assert.match(h.node('modal').innerHTML, /Local grant &lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;friends&quot;/);
  assert.doesNotMatch(h.node('modal').innerHTML, /<img src=x|<b>my<\/b>/);
  assert.match(h.node('modal').innerHTML, /Keep &lt;b&gt;my&lt;\/b&gt; notes\./);
  h.action('detail', { id });
  assert.match(h.node('modal').innerHTML, /Personal information, not reviewed by NextMajor/);
  assert.match(h.node('modal').innerHTML, /No source link yet/);
  h.action('personal-program', { id });
  assert.match(h.node('modal').innerHTML, /name="name"[^>]*value="Local grant &lt;img/);
  const restored = NM.normalizeState(JSON.parse(h.saved.get(NM.STORAGE_KEY)), h.programs);
  assert.equal(restored.customPrograms[id].name, name);
  assert.equal(restored.plans[id].notes, 'Keep <b>my</b> notes.');
  assert.equal(NM.totalXP(restored), 0);
});

test('manual form edits preserve application progress and prefill the actual saved fields', () => {
  const h = harness();
  h.submit('personalProgramForm', programFields({ name: 'Local university', type: 'university', provider: 'Foundation', country: 'indonesia', degree: 'S2', url: 'https://example.org/study', targetDate: '2027-05-01', notes: 'First note.' }));
  const id = Object.keys(h.api.state.customPrograms)[0];
  NM.toggleCheck(h.api.state, id, 'cv', true);
  const xp = NM.totalXP(h.api.state);
  h.action('personal-program', { id });
  const html = h.node('modal').innerHTML;
  assert.match(html, /value="Foundation"/);
  assert.match(html, /value="university" selected/);
  assert.match(html, /value="indonesia" selected/);
  assert.match(html, /value="S2" selected/);
  assert.match(html, /value="https:\/\/example\.org\/study"/);
  assert.match(html, /value="2027-05-01"/);
  assert.match(html, />First note\.<\/textarea>/);
  h.submit('personalProgramForm', programFields({ name: 'Renamed university', type: 'university', provider: 'Foundation', country: 'indonesia', degree: 'S2', targetDate: '2027-05-02', notes: 'Updated note.' }), { id });
  assert.equal(Object.keys(h.api.state.customPrograms).length, 1);
  assert.equal(h.api.state.customPrograms[id].name, 'Renamed university');
  assert.equal(h.api.state.plans[id].checks.cv, true);
  assert.equal(h.api.state.plans[id].targetDate, '2027-05-02');
  assert.equal(h.api.state.plans[id].notes, 'Updated note.');
  assert.equal(NM.totalXP(h.api.state), xp);
});

test('task submit, completion, editing, filtering and confirmed deletion use the actual action hooks', () => {
  const h = harness();
  h.submit('personalTaskForm', taskFields({ title: 'Task <svg onload=alert(1)>', dueDate: '2027-03-05', notes: 'Bring ID.' }));
  const task = h.api.state.tasks[0];
  assert.ok(task);
  assert.match(h.node('main').innerHTML, /Task &lt;svg onload=alert\(1\)&gt;/);
  h.action('personal-task', { id: task.id });
  assert.match(h.node('modal').innerHTML, /value="2027-03-05"/);
  assert.match(h.node('modal').innerHTML, />Bring ID\.<\/textarea>/);
  h.action('close');
  for (const fn of h.documentListeners.change) fn({ target: { dataset: { personalCheck: task.id }, checked: true } });
  assert.equal(h.api.state.tasks[0].completed, true);
  h.action('task-filter', { filter: 'done' });
  assert.match(h.node('main').innerHTML, /Task &lt;svg/);
  h.action('delete-task', { id: task.id });
  assert.equal(h.api.state.tasks.length, 1, 'Opening confirmation must not delete the task');
  assert.match(h.node('modal').innerHTML, /Delete this task/);
  h.action('confirm-personal-delete', { id: task.id, kind: 'task' });
  assert.equal(h.api.state.tasks.length, 0);
  assert.equal(NM.totalXP(h.api.state), 0);
});

test('personal events create, prefill, edit and delete while remaining distinct from official schedules', () => {
  const h = harness();
  h.submit('personalEventForm', eventFields({ title: 'Fair <b>Jakarta</b>', endDate: '2027-03-06', location: 'Hall & online', url: 'https://example.org/fair', notes: 'Bring a CV.' }));
  const event = h.api.state.events[0];
  assert.equal(h.api.view, 'calendar');
  assert.match(h.node('main').innerHTML, /Fair &lt;b&gt;Jakarta&lt;\/b&gt;/);
  h.action('personal-event', { id: event.id });
  const html = h.node('modal').innerHTML;
  assert.match(html, /Personal event · all day/);
  assert.match(html, /not treated as an official scholarship schedule/);
  assert.match(html, /value="2027-03-06"/);
  assert.match(html, /value="Hall &amp; online"/);
  assert.match(html, /value="https:\/\/example\.org\/fair"/);
  assert.match(html, />Bring a CV\.<\/textarea>/);
  h.submit('personalEventForm', eventFields({ title: 'Changed fair', date: '2027-04-02', location: 'Room 3' }), { id: event.id });
  assert.equal(h.api.state.events.length, 1);
  assert.equal(h.api.state.events[0].id, event.id);
  assert.equal(h.api.state.events[0].date, '2027-04-02');
  h.action('delete-event', { id: event.id });
  assert.equal(h.api.state.events.length, 1);
  h.action('confirm-personal-delete', { id: event.id, kind: 'event' });
  assert.equal(h.api.state.events.length, 0);
  assert.equal(NM.totalXP(h.api.state), 0);
});

test('personal form validation is localized and prevents partial or invalid records', () => {
  for (const language of ['en', 'id']) {
    const h = harness(language);
    h.submit('personalProgramForm', programFields({ name: '  ' }));
    assert.equal(Object.keys(h.api.state.customPrograms).length, 0);
    assert.equal(h.node('personalProgramError').textContent, language === 'en' ? 'Enter an opportunity name.' : 'Tulis nama peluang terlebih dahulu.');
    h.submit('personalProgramForm', programFields({ url: 'javascript:alert(1)' }));
    assert.equal(Object.keys(h.api.state.customPrograms).length, 0);
    assert.match(h.node('personalProgramError').textContent, /https:\/\//);
    h.submit('personalTaskForm', taskFields({ dueDate: '2027-02-29' }));
    assert.equal(h.api.state.tasks.length, 0);
    h.submit('personalEventForm', eventFields({ endDate: '2027-03-04' }));
    assert.equal(h.api.state.events.length, 0);
    assert.equal(h.node('personalEventError').textContent, language === 'en' ? 'The end date must be on or after the start date.' : 'Tanggal selesai harus sama atau setelah tanggal mulai.');
  }
});

test('V9 backup import accepts personal records and confirmation preserves their definitions and links', async () => {
  const h = harness();
  const original = NM.defaultState();
  const program = NM.upsertCustomProgram(original, { name: 'Restored scholarship', type: 'scholarship' });
  NM.upsertTask(original, { title: 'Restored task', planId: program.id });
  NM.upsertEvent(original, { title: 'Restored event', date: '2027-06-20', planId: program.id });
  original.settings.language = 'en';
  const content = JSON.stringify(original);
  for (const fn of h.node('importFile').listeners.change) await fn({ target: { files: [{ size: content.length, async text() { return content; } }] } });
  assert.ok(h.api.pendingImport);
  assert.match(h.node('modal').innerHTML, /Restore this backup/);
  h.action('confirm-import');
  assert.equal(h.api.state.version, 9);
  assert.equal(h.api.state.customPrograms[program.id].name, 'Restored scholarship');
  assert.equal(h.api.state.tasks[0].planId, program.id);
  assert.equal(h.api.state.events[0].planId, program.id);
  assert.equal(NM.totalXP(h.api.state), 0);
});

test('backup upload-size feedback states the actual 10 MB limit in English', async () => {
  const h = harness();
  for (const fn of h.node('importFile').listeners.change) await fn({ target: { files: [{ size: 10 * 1024 * 1024 + 1, async text() { throw new Error('Should not read oversized file'); } }] } });
  assert.match(h.node('toasts').innerHTML, /10 MB/);
  assert.doesNotMatch(h.node('toasts').innerHTML, /1 MB|File terlalu besar/);
});

test('catalog titles invoke details while personal plan titles open their saved preparation', () => {
  const h = harness();
  const catalogProgram = h.programs[0];
  assert.match(h.api.cardHTML(catalogProgram), new RegExp(`class="card-title-button" data-action="detail" data-id="${catalogProgram.id}"`));
  h.action('detail', { id: catalogProgram.id });
  assert.match(h.node('modal').innerHTML, /Save & start a plan/);
  const personal = NM.upsertCustomProgram(h.api.state, { name: 'New plan', type: 'university' });
  assert.match(h.api.planCardHTML({ id: personal.id, ...h.api.state.plans[personal.id] }), new RegExp(`data-action="plan" data-id="${personal.id}"`));
  h.action('plan', { id: personal.id });
  assert.match(h.node('modal').innerHTML, /id="modalProgress"/);
});

test('catalog filter drafts apply together, close the panel, and removable chips restore the catalog', () => {
  const h = harness();
  h.action('view', { view: 'explore' });
  const all = h.node('main').innerHTML;
  const allCount = new RegExp(`${h.programs.length} opportunities`);
  assert.match(all, allCount);
  assert.match(all, /class="segmented" role="group"/);
  h.action('open-filters');
  assert.match(h.node('main').innerHTML, /id="filterButton"[^>]*aria-expanded="true"/);
  h.node('countryFilter').value = 'japan';
  assert.match(h.node('main').innerHTML, allCount, 'unsubmitted field changes do not filter the catalog');
  h.submit('catalogFilterForm', { country: 'japan', degree: 'S2', sort: 'name' });
  assert.match(h.node('main').innerHTML, new RegExp(`${h.programs.filter(p=>p.country==='japan'&&p.levels.includes('S2')).length} opportunities`));
  assert.match(h.node('main').innerHTML, /aria-label="Remove filter Japan"/);
  assert.match(h.node('main').innerHTML, /id="filterButton"[^>]*aria-expanded="false"/);
  h.action('remove-filter', { filter: 'country' });
  assert.doesNotMatch(h.node('main').innerHTML, /aria-label="Remove filter Japan"/);
  assert.match(h.node('main').innerHTML, /aria-label="Remove filter Master’s"/);
  h.action('reset-filters');
  assert.match(h.node('main').innerHTML, allCount);
});

test('Traktir labels its non-payment demo, explains the QR, and keeps amount and share actions honest', () => {
  const h = harness();
  h.sandbox.ASSETS.qrisDemo = 'data:image/svg+xml;base64,REVNTw==';
  h.action('view', { view: 'support' });
  const html = h.node('main').innerHTML;
  assert.match(html, /Design preview\. Not for payment\./);
  assert.match(html, /DEMO/);
  assert.match(html, /class="qris-demo-image"/);
  assert.match(html, /No money is sent/);
  assert.match(html, /Every feature and XP reward stays the same, with or without a contribution/);
  assert.doesNotMatch(html, /selfReportSupport|mockQrCanvas|payment verified|Payment successful|Aku Sudah Traktir/);
  h.action('support-demo');
  assert.match(h.node('modal').innerHTML, /NEXTMAJOR DEMO/);
  assert.match(h.node('modal').innerHTML, /NO PAYMENT/);
  h.action('close');
  h.action('support-amount', { amount: '50000' });
  assert.match(h.node('main').innerHTML, /data-amount="50000" aria-pressed="true"/);
  for (const fn of h.documentListeners.input) fn({ target: { id: 'supportCustomAmount', value: '50000' } });
  assert.match(h.node('supportAmountLabel').textContent, /50\.000/);
  const amountInput = { id: 'supportCustomAmount', value: '-5', dataset: {} };
  for (const fn of h.documentListeners.change) fn({ target: amountInput });
  assert.equal(amountInput.value, '1000');
  assert.match(h.node('supportAmountLabel').textContent, /1\.000/);
  assert.equal(h.node('supportAmountFeedback').hidden, false);
  assert.match(h.node('supportAmountFeedback').textContent, /Amount adjusted/);
  amountInput.value = '10000001';
  for (const fn of h.documentListeners.change) fn({ target: amountInput });
  assert.equal(amountInput.value, '10000000');
  h.action('share-nextmajor');
  assert.match(h.node('shareLinkStatus').textContent, /Link selected\. Copy from your browser menu/);
  assert.equal(h.sandbox.document.activeElement, h.node('nextmajorShareLink'));
  assert.match(h.node('main').innerHTML, /id="nextmajorShareLink"[^>]+value="https:\/\/nextmajor-journey-v7-84fc\.ellion-bless-2935\.chatgpt\.site\/"/);
  assert.equal(NM.totalXP(h.api.state), 0);
  const shell = fs.readFileSync(path.join(ROOT, 'src/shell.html'), 'utf8');
  assert.match(shell, /class="nav-item support-nav"[^>]*data-view="support"/);
});

test('Traktir presets and custom amounts select the matching meal scene without awarding XP', () => {
  for (const language of ['en', 'id']) {
    const h = harness(language);
    h.sandbox.ASSETS.majoMeals = { noodles: 'data:image/webp;base64,Tk9PRExFUw==', coffee: 'data:image/webp;base64,Q09GRkVF', rendang: 'data:image/webp;base64,UkVOREFORw==' };
    h.action('view', { view: 'support' });
    for (const [amount, scene, en, id] of [[15000, 'noodles', 'Indomie with egg', 'Indomie telur'], [25000, 'coffee', 'Coffee Latte', 'Coffee Latte'], [50000, 'rendang', 'Nasi rendang', 'Nasi rendang']]) {
      h.action('support-amount', { amount: String(amount) });
      const html = h.node('main').innerHTML;
      assert.match(html, new RegExp(`data-amount="${amount}" aria-pressed="true"`));
      assert.match(html, new RegExp(`id="supportMajo"[^>]+data-motion-style="${scene}"`));
      assert.ok(html.includes(`src="${h.sandbox.ASSETS.majoMeals[scene]}"`));
      assert.ok(html.includes(`<strong id="supportSceneTitle">${language === 'en' ? en : id}</strong>`));
      assert.doesNotMatch(html, /data-amount="40000"/);
    }

    const tierNodes = [15000, 25000, 50000].map(amount => Object.assign(h.node('tier-' + amount), { dataset: { amount: String(amount) } }));
    h.sandbox.document.querySelectorAll = selector => selector === '.support-tier' ? tierNodes : [];
    for (const [amount, scene] of [[14999, 'noodles'], [15000, 'noodles'], [24999, 'noodles'], [25000, 'coffee'], [49999, 'coffee'], [50000, 'rendang'], [10000000, 'rendang']]) {
      for (const listener of h.documentListeners.input) listener({ target: { id: 'supportCustomAmount', value: String(amount), dataset: {} } });
      assert.equal(h.node('supportMajo').dataset.motionStyle, scene, `custom amount ${amount}`);
      assert.equal(h.node('supportMajo').src, h.sandbox.ASSETS.majoMeals[scene]);
      for (const tier of tierNodes) assert.equal(tier.getAttribute('aria-pressed'), String(Number(tier.dataset.amount) === amount));
    }
    const invalid = { id: 'supportCustomAmount', value: 'invalid', dataset: {} };
    for (const listener of h.documentListeners.change) listener({ target: invalid });
    assert.equal(invalid.value, '25000');
    assert.equal(h.node('supportMajo').dataset.motionStyle, 'coffee');
    assert.equal(h.node('supportAmountFeedback').hidden, false);
    assert.equal(NM.totalXP(h.api.state), 0);
  }
});

test('share-link success copies only the canonical website URL, never browser-local plans or location details', async () => {
  const h = harness();
  h.submit('personalProgramForm', programFields({ name: 'Private scholarship name', notes: 'Private note for my referee.' }));
  h.api.state.profile.name = 'Private preferred name';
  Object.assign(h.sandbox.location, { hash: '#plans', search: '?session=private-value', href: 'file:///private-personal-folder/NextMajor.html#plans' });
  h.action('view', { view: 'support' });
  const before = JSON.stringify(h.api.state), copied = [];
  h.sandbox.navigator.clipboard = { async writeText(value) { copied.push(value); } };
  h.action('share-nextmajor');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(copied, ['https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/']);
  assert.match(h.node('shareLinkStatus').textContent, /Link copied\. Ready to share with a friend\./);
  assert.match(h.node('toasts').innerHTML, /NextMajor link copied/);
  assert.doesNotMatch(h.node('main').innerHTML, /Private preview|Pratinjau privat/);
  assert.equal(JSON.stringify(h.api.state), before);
});

test('share-link unavailable or rejected clipboard falls back to a selected link without claiming success', async () => {
  for (const unavailable of [true, false]) {
    const h = harness();
    h.action('view', { view: 'support' });
    const field = h.node('nextmajorShareLink');
    field.value = h.node('main').innerHTML.match(/id="nextmajorShareLink"[^>]+value="([^"]+)"/)[1];
    let selected = false;
    field.select = () => { selected = true; };
    if (!unavailable) h.sandbox.navigator.clipboard = { async writeText() { throw new Error('Permission denied'); } };
    h.action('share-nextmajor');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(selected, true);
    assert.equal(h.sandbox.document.activeElement, field);
    assert.equal(field.value, 'https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/');
    assert.match(h.node('shareLinkStatus').textContent, /Link selected\. Copy from your browser menu or press Ctrl\/Cmd\+C\./);
    assert.doesNotMatch(h.node('shareLinkStatus').textContent + h.node('toasts').innerHTML, /Link copied|link copied/);
  }
});

test('Share opens the real bilingual dialog with encoded app links and only the canonical website payload', () => {
  for (const [language, text] of [['en', 'Find scholarships and universities, then plan your next step with NextMajor.'], ['id', 'Cari beasiswa dan kampus, lalu siapkan langkahmu bersama NextMajor.']]) {
    const h = harness(language);
    h.submit('personalProgramForm', programFields({ name: 'Private scholarship', notes: 'Private referee note.' }));
    h.api.state.profile.name = 'Private person';
    Object.assign(h.sandbox.location, { href: 'file:///private-folder/index.html?token=private#plans', search: '?token=private', hash: '#plans' });
    h.action('view', { view: 'support' });
    const before = JSON.stringify(h.api.state);
    assert.match(h.node('main').innerHTML, /data-action="open-share" aria-haspopup="dialog"/);
    assert.match(h.node('main').innerHTML, /data-action="share-nextmajor"/);
    assert.doesNotMatch(h.node('main').innerHTML, /<label for="nextmajorShareLink"/);
    h.action('open-share');
    const html = h.node('modal').innerHTML;
    assert.equal(h.api.dialogType, 'share');
    assert.equal(h.node('modal').open, true);
    assert.equal(h.sandbox.document.activeElement, h.node('modalTitle'));
    assert.match(html, /class="share-sheet"/);
    assert.match(html, /id="shareDialogStatus"[^>]+role="status"[^>]+aria-live="polite"/);
    assert.doesNotMatch(html, /Private preview|Pratinjau privat|shareDialogLink|data-action="share-copy"/);
    assert.doesNotMatch(html, /data-action="share-device"/, 'unsupported native sharing is not offered');
    const links = [...html.matchAll(/<a class="share-destination" href="([^"]+)" target="_blank" rel="noopener noreferrer"/g)].map(match => new URL(match[1].replaceAll('&amp;', '&')));
    assert.deepEqual(links.map(url => url.origin + url.pathname), ['https://wa.me/', 'https://t.me/share/url', 'https://x.com/intent/tweet', 'https://www.threads.com/intent/post']);
    assert.deepEqual([...html.matchAll(/class="share-logo share-logo-([^"]+)"/g)].map(match => match[1]), ['whatsapp', 'telegram', 'x', 'threads']);
    const canonical = 'https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/';
    assert.equal(links[0].searchParams.get('text'), text + '\n' + canonical);
    assert.deepEqual([...links[0].searchParams.keys()], ['text'], 'the sender chooses the recipient');
    for (const url of links.slice(1)) {
      assert.equal(url.searchParams.get('url'), canonical);
      assert.equal(url.searchParams.get('text'), text);
      assert.deepEqual([...url.searchParams.keys()].sort(), ['text', 'url']);
    }
    assert.doesNotMatch(decodeURIComponent(html), /Private scholarship|Private referee|Private person|private-folder|token=|#plans/);
    assert.equal(JSON.stringify(h.api.state), before);
  }
});

test('native sharing is called from the action once with public data and does not claim a message was sent', async () => {
  const h = harness(), calls = [];
  let finish;
  h.sandbox.navigator.canShare = data => data.url.startsWith('https://');
  h.sandbox.navigator.share = data => { calls.push({ ...data }); return new Promise(resolve => { finish = resolve; }); };
  h.action('open-share');
  assert.match(h.node('modal').innerHTML, /id="shareDeviceButton" data-action="share-device"/);
  const before = JSON.stringify(h.api.state);
  h.action('share-device');
  assert.equal(calls.length, 1, 'native sharing starts synchronously in the click action');
  assert.deepEqual(calls[0], { title: 'NextMajor', text: 'Find scholarships and universities, then plan your next step with NextMajor.', url: 'https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/' });
  assert.equal(h.node('shareDeviceButton').disabled, true);
  assert.equal(h.node('shareDeviceButton').getAttribute('aria-busy'), 'true');
  h.action('share-device');
  assert.equal(calls.length, 1, 'a pending native share cannot be duplicated');
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.node('shareDeviceButton').disabled, false);
  assert.equal(h.node('shareDeviceButton').getAttribute('aria-busy'), null);
  assert.match(h.node('shareDialogStatus').textContent, /Check your selected app to finish sharing/);
  assert.doesNotMatch(h.node('shareDialogStatus').textContent + h.node('toasts').innerHTML, /sent|success|Link copied/i);
  assert.equal(JSON.stringify(h.api.state), before);
});

test('native share cancellation, rejection and synchronous errors leave honest fallback choices', async () => {
  for (const [name, synchronous, expected] of [['AbortError', false, /Sharing stopped/], ['NotAllowedError', false, /Device sharing could not finish/], ['TypeError', true, /Device sharing could not finish/]]) {
    const h = harness();
    h.sandbox.navigator.share = () => {
      const error = Object.assign(new Error('Native test failure'), { name });
      if (synchronous) throw error;
      return Promise.reject(error);
    };
    h.action('open-share');
    h.action('share-device');
    await new Promise(resolve => setImmediate(resolve));
    assert.match(h.node('shareDialogStatus').textContent, expected);
    assert.match(h.node('modal').innerHTML, /WhatsApp/);
    assert.match(h.node('modal').innerHTML, /Telegram/);
    assert.match(h.node('modal').innerHTML, /Threads/);
    assert.doesNotMatch(h.node('modal').innerHTML, /data-action="share-copy"/);
    assert.equal(h.node('shareDeviceButton').disabled, false);
    assert.doesNotMatch(h.node('shareDialogStatus').textContent + h.node('toasts').innerHTML, /sent|success|Link copied/i);
  }
});

test('unsupported or rejected share capability leaves social links and copying available', async () => {
  for (const capability of ['absent', 'false', 'throws']) {
    const h = harness();
    h.action('view', { view: 'support' });
    let called = false;
    if (capability !== 'absent') {
      h.sandbox.navigator.share = async () => { called = true; };
      h.sandbox.navigator.canShare = () => { if (capability === 'throws') throw new Error('Blocked'); return false; };
    }
    h.action('open-share');
    assert.doesNotMatch(h.node('modal').innerHTML, /data-action="share-device"/);
    h.action('share-device');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(called, false);
    assert.match(h.node('shareDialogStatus').textContent, /Choose one of the apps above/);
    assert.match(h.node('modal').innerHTML, /class="share-more-options"[\s\S]+href="mailto:\?subject=NextMajor/);
    assert.match(h.node('main').innerHTML, /data-action="share-nextmajor"/);
  }
});

test('copying from the sharing card still works after closing the platform chooser', async () => {
  for (const outcome of ['success', 'absent', 'rejects', 'throws']) {
    const h = harness(), copied = [];
    if (outcome !== 'absent') h.sandbox.navigator.clipboard = { writeText(value) {
      if (outcome === 'throws') throw new Error('Clipboard blocked');
      if (outcome === 'rejects') return Promise.reject(new Error('Clipboard denied'));
      copied.push(value); return Promise.resolve();
    } };
    h.action('view', { view: 'support' });
    h.action('open-share');
    h.action('close');
    const field = h.node('nextmajorShareLink');
    field.value = h.node('main').innerHTML.match(/id="nextmajorShareLink"[^>]+value="([^"]+)"/)[1];
    let selected = false;
    field.select = () => { selected = true; };
    h.action('share-nextmajor');
    await new Promise(resolve => setImmediate(resolve));
    if (outcome === 'success') {
      assert.deepEqual(copied, ['https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/']);
      assert.match(h.node('shareLinkStatus').textContent, /Link copied/);
      assert.equal(selected, false);
    } else {
      assert.equal(selected, true);
      assert.equal(h.sandbox.document.activeElement, field);
      assert.match(h.node('shareLinkStatus').textContent, /Link selected\. Copy from your browser menu/);
      assert.doesNotMatch(h.node('shareLinkStatus').textContent + h.node('toasts').innerHTML, /Link copied|link copied/);
    }
  }
});

test('a native share completing after the dialog closes cannot overwrite unrelated dialog feedback', async () => {
  const h = harness();
  let finish;
  h.sandbox.navigator.share = () => new Promise(resolve => { finish = resolve; });
  h.action('open-share');
  h.action('share-device');
  h.action('support-demo');
  h.node('shareDialogStatus').isConnected = false;
  const html = h.node('modal').innerHTML;
  finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.api.dialogType, 'support-demo');
  assert.equal(h.node('modal').innerHTML, html);
  assert.equal(h.node('shareDialogStatus').textContent, '');
});

test('quick guide presents four actionable steps in both languages and continues the actual next step', () => {
  for (const [language, headings] of [['en', ['Set your goals', 'Choose your options', 'Prepare your application', 'Record your submission']], ['id', ['Tentukan tujuan', 'Pilih peluang', 'Siapkan aplikasi', 'Catat pengiriman']]]) {
    const h = harness(language);
    h.action('help');
    assert.equal(h.api.dialogType, 'help');
    const html = h.node('modal').innerHTML;
    const guide = html.match(/<ol class="quick-guide">([\s\S]*?)<\/ol>/)[1];
    assert.deepEqual([...guide.matchAll(/<h3>([^<]+)<\/h3>/g)].map(match => match[1]), headings);
    assert.equal((guide.match(/<ul>/g) || []).length, 4);
    assert.equal((guide.match(/<li>/g) || []).length, 9, 'four numbered stages contain five short bullet points');
    assert.match(guide, language === 'en' ? /official portal/ : /portal resmi/);
    assert.match(html, language === 'en' ? /Keep a backup in Settings/ : /Buat cadangan di Pengaturan/);
    assert.doesNotMatch(html, /data-action="mascot-gallery"/);
    h.action('next');
    assert.equal(h.api.dialogType, 'profile', 'first-time user continues to the actual goal-setting form');
    assert.match(h.node('modal').innerHTML, /id="profileForm"/);
  }
});

test('comparison selection exposes one, two and three-option states, rejects a fourth, clears and saves real choices', () => {
  const h = harness();
  h.action('view', { view: 'explore' });
  assert.equal(h.node('compareTray').hidden, true);
  const selected = h.programs.slice(0, 4);
  function choose(program, checked = true) {
    const input = { dataset: { compare: program.id }, checked, id: '' };
    for (const listener of h.documentListeners.change) listener({ target: input });
    return input;
  }
  choose(selected[0]);
  assert.equal(h.node('compareTray').hidden, false);
  assert.match(h.node('compareTray').innerHTML, /1 option selected/);
  assert.match(h.node('compareTray').innerHTML, /Choose one more to compare/);
  assert.match(h.node('compareTray').innerHTML, /data-action="compare" disabled/);
  h.action('compare');
  assert.notEqual(h.api.dialogType, 'compare');
  choose(selected[1]);
  assert.match(h.node('compareTray').innerHTML, /2 options selected/);
  assert.doesNotMatch(h.node('compareTray').innerHTML, /data-action="compare" disabled/);
  choose(selected[2]);
  assert.match(h.node('compareTray').innerHTML, /3 options selected/);
  assert.equal(choose(selected[3]).checked, false);
  assert.match(h.node('compareTray').innerHTML, /3 options selected/);
  choose(selected[2], false);
  assert.match(h.node('compareTray').innerHTML, /2 options selected/);
  h.action('clear-compare');
  assert.equal(h.node('compareTray').hidden, true);
  assert.doesNotMatch(h.api.cardHTML(selected[0]), new RegExp(`data-compare="${selected[0].id}" checked`));
  choose(selected[0]);
  choose(selected[1]);
  h.action('compare');
  assert.equal(h.api.dialogType, 'compare');
  const dialog = h.node('modal').innerHTML;
  assert.match(dialog, /class="compare-table-wrap" tabindex="0" role="region"/);
  for (const item of selected.slice(0, 2)) assert.ok(dialog.includes(item.name));
  assert.match(dialog, /scope="col"/);
  assert.match(dialog, /scope="row"/);
  h.action('finish-compare');
  assert.equal(h.api.view, 'plans');
  assert.deepEqual(Object.keys(h.api.state.plans).sort(), selected.slice(0, 2).map(item => item.id).sort());
  assert.equal(NM.totalXP(h.api.state), 20);
  assert.equal(h.node('compareTray').hidden, true);
});

test('configured issued QR image shows recipient and download without inventing payment confirmation', () => {
  const h = harness();
  h.sandbox.SUPPORT_CONFIG = { qrisImage: 'data:image/png;base64,AA==', recipientName: 'NextMajor <b>team</b>', providerName: 'Issued provider' };
  const html = h.api.supportHTML();
  assert.match(html, /class="qris-image"/);
  assert.match(html, /NextMajor &lt;b&gt;team&lt;\/b&gt;/);
  assert.match(html, /download="NextMajor_QRIS.png"/);
  assert.doesNotMatch(html, /Payments are not (?:yet available|available yet)|payment verified|Payment successful/);
  assert.match(html, /does not automatically confirm payments/);
});

test('user-written names are not translated in plan details or deletion confirmation', () => {
  const h = harness();
  const program = NM.upsertCustomProgram(h.api.state, { name: 'Jepang', type: 'university' });
  h.action('detail', { id: program.id });
  assert.match(h.node('modal').innerHTML, /id="modalTitle"[^>]*>Jepang<\/h2>/);
  h.action('plan', { id: program.id });
  assert.match(h.node('modal').innerHTML, /id="modalTitle"[^>]*>Jepang<\/h2>/);
  const task = NM.upsertTask(h.api.state, { title: 'Jepang' });
  h.action('delete-task', { id: task.id });
  assert.match(h.node('modal').innerHTML, /<p>Jepang<\/p>/);
});

test('editing a task from a plan carries its return context and reopens the same plan', () => {
  const h = harness();
  const program = NM.upsertCustomProgram(h.api.state, { name: 'Application plan', type: 'scholarship' });
  const task = NM.upsertTask(h.api.state, { title: 'Ask referee', planId: program.id });
  h.action('plan', { id: program.id });
  assert.match(h.node('modal').innerHTML, new RegExp(`data-action="personal-task" data-id="${task.id}"`));
  h.action('personal-task', { id: task.id });
  assert.match(h.node('modal').innerHTML, new RegExp(`data-return-plan="${program.id}"`));
  h.submit('personalTaskForm', taskFields({ title: 'Ask referee tomorrow', planId: program.id }), { id: task.id, returnPlan: program.id });
  assert.equal(h.api.dialogType, 'plan');
  assert.equal(h.api.currentPlan, program.id);
  assert.match(h.node('modal').innerHTML, /Ask referee tomorrow/);
});

test('a queued close event from the previous modal cannot clear a newly opened plan modal', () => {
  const h = harness();
  h.action('personal-program');
  h.submit('personalProgramForm', programFields());
  const id = Object.keys(h.api.state.customPrograms)[0];
  assert.equal(h.node('modal').open, true);
  for (const fn of h.node('modal').listeners.close) fn();
  assert.equal(h.api.dialogType, 'plan');
  assert.equal(h.api.currentPlan, id);
});

test('account profile saving and browser history preserve a manually added plan', () => {
  const h = harness();
  h.submit('personalProgramForm', programFields({ name: 'My independent study opportunity' }));
  const id = Object.keys(h.api.state.customPrograms)[0];
  h.api.navigate('profile');
  assert.match(h.node('main').innerHTML, /id="accountProfileForm"/);

  h.submit('accountProfileForm', { name: 'Ayu', degree: 'S2', field: 'Technology', countries: ['japan'] });
  assert.equal(h.api.state.profile.name, 'Ayu');
  assert.equal(h.api.state.profile.degree, 'S2');
  assert.deepEqual(Array.from(h.api.state.profile.countries), ['japan']);
  assert.ok(h.api.state.plans[id]);
  assert.equal(h.api.state.customPrograms[id].name, 'My independent study opportunity');
  assert.equal(JSON.parse(h.saved.get(NM.STORAGE_KEY)).profile.name, 'Ayu');

  h.api.navigate('signup');
  h.sandbox.location.hash = '#profile';
  for (const listener of h.windowListeners.popstate || []) listener({});
  assert.equal(h.api.view, 'profile');
  assert.match(h.node('main').innerHTML, /id="accountProfileForm"/);

  h.sandbox.location.hash = '#login';
  for (const listener of h.windowListeners.popstate || []) listener({});
  assert.equal(h.api.view, 'login');
  assert.match(h.node('main').innerHTML, /signin-with-chatgpt\?return_to=/);
  assert.ok(h.api.state.plans[id]);
  assert.equal(h.api.state.customPrograms[id].name, 'My independent study opportunity');
});

test('account access uses real platform navigation in both hosted and standalone contexts without a fabricated session', () => {
  const h = harness();
  h.submit('personalProgramForm', programFields({ name: 'Keep my independent study plan' }));
  h.api.state.profile.name = 'Ayu <script>unsafe</script>';
  h.api.render();
  const originalState = JSON.stringify(h.api.state);
  let popup = h.node('profileDropdown').innerHTML;
  assert.match(popup, /Ayu &lt;script&gt;unsafe&lt;\/script&gt;/);
  assert.doesNotMatch(popup, /<script>|You are signed in|authenticated user/i);
  for (const [action, returnTo] of [['signin', '%2F%23profile'], ['signout', '%2F%23home']]) {
    const link = popup.match(new RegExp(`<a[^>]+href="https://nextmajor-journey-v7-84fc\\.ellion-bless-2935\\.chatgpt\\.site/${action}-with-chatgpt\\?return_to=${returnTo}"[^>]*>`))?.[0];
    assert.ok(link, `${action} opens the verified website origin from a standalone file`);
    assert.match(link, /target="_blank" rel="noopener noreferrer"/);
    assert.doesNotMatch(link, /data-action/);
  }
  assert.match(popup, /Your plans stay saved in this browser\./);
  assert.equal(JSON.stringify(h.api.state), originalState);

  Object.assign(h.sandbox.location, { protocol: 'https:', origin: 'https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site', pathname: '//untrusted.example/path' });
  h.api.render();
  popup = h.node('profileDropdown').innerHTML;
  for (const [action, returnTo] of [['signin', '%2F%23profile'], ['signout', '%2F%23home']]) {
    const link = popup.match(new RegExp(`<a[^>]+href="/${action}-with-chatgpt\\?return_to=${returnTo}"[^>]*>`))?.[0];
    assert.ok(link, `${action} uses a fixed safe relative return path on the hosted site`);
    assert.match(link, /target="_top"/);
    assert.doesNotMatch(link, /data-action|target="_blank"/);
  }
  assert.equal(JSON.stringify(h.api.state), originalState, 'rendering account access never clears or reclassifies browser data');
  h.api.navigate('login');
  assert.match(h.node('main').innerHTML, /class="btn primary account-provider"[^>]+target="_top"/);
  assert.match(h.node('main').innerHTML, /Signing in with ChatGPT does not yet sync this data to other devices\./, 'the account page explains the cross-device limitation');
});

test('the profile passport reports real current-level progress and real milestone states', () => {
  const h = harness();
  for (const [points, level, value, max, remainder] of [[0, 1, 0, 30, 30], [35, 2, 5, 50, 45], [80, 3, 0, 45, 45], [160, 5, 1, 1, null]]) {
    h.api.state.awards = points ? { 'test:earned': { points, label: 'Recorded achievement', at: '2026-12-08T00:00:00Z' } } : {};
    h.api.render();
    const popup = h.node('profileDropdown').innerHTML;
    const levelLabel = popup.match(/id="accountPassportHeading"[^>]*>([\s\S]*?)<\/span><\/span>/)?.[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    assert.match(levelLabel || '', new RegExp(`\\bLevel ${level}\\b`));
    assert.match(popup, new RegExp(`id="xpLabel">${points} <span>XP</span>`));
    assert.match(popup, new RegExp(`<progress class="profile-xp-progress" value="${value}" max="${max}"`));
    assert.match(popup, remainder === null ? /Highest level reached\. Your journey continues\./ : new RegExp(`${remainder} XP to `));
    assert.equal((popup.match(/class="profile-stamp"/g) || []).length, 4, 'XP alone must not fabricate current readiness stamps');
    if (points === 160) {
      assert.match(popup, /class="profile-xp-caption"><span>Highest level<\/span>/);
      assert.doesNotMatch(popup, /passport is complete|paspor pertamamu lengkap/i, 'maximum XP must not claim all preparation milestones are complete');
    }
  }
  h.api.state.profile = { name: 'Ayu', degree: 'S2', field: 'Technology', countries: ['japan'] };
  const id = h.programs[0].id;
  NM.savePlan(h.api.state, id);
  NM.toggleCheck(h.api.state, id, 'eligibility', true);
  h.api.render();
  const popup = h.node('profileDropdown').innerHTML;
  assert.equal((popup.match(/class="profile-stamp is-earned"/g) || []).length, 2);
  assert.match(popup, /Study goals set: completed/);
  assert.match(popup, /Opportunity requirements reviewed: completed/);
  assert.match(popup, /Preparation reviewed: not yet completed/);
  h.action('passport');
  assert.equal(h.api.dialogType, 'passport');
});

test('profile rewards celebrate only an actual first-time XP increase and popup close restores focus', () => {
  const h = harness();
  h.api.navigate('profile');
  const fields = { name: 'Ayu', degree: 'S2', field: 'Technology', countries: ['japan'] };
  h.submit('accountProfileForm', fields);
  assert.equal(NM.totalXP(h.api.state), 30);
  assert.equal(h.node('toasts').replacements.filter(child => /\+30 XP/.test(child.innerHTML)).length, 1);
  h.submit('accountProfileForm', fields);
  assert.equal(NM.totalXP(h.api.state), 30);
  assert.equal(h.node('toasts').replacements.filter(child => /\+30 XP/.test(child.innerHTML)).length, 1);
  h.node('profileDropdown').hidden = true;
  h.action('account-menu');
  assert.equal(h.node('profileDropdown').hidden, false);
  assert.equal(h.node('profileButton').getAttribute('aria-expanded'), 'true');
  let prevented = false;
  for (const listener of h.documentListeners.keydown || []) listener({ key: 'Escape', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(h.node('profileDropdown').hidden, true);
  assert.equal(h.node('profileButton').getAttribute('aria-expanded'), 'false');
  assert.equal(h.sandbox.document.activeElement, h.node('profileButton'));
  h.action('account-menu');
  h.action('account-menu-close');
  assert.equal(h.node('profileDropdown').hidden, true);
  assert.equal(h.sandbox.document.activeElement, h.node('profileButton'));
});

test('Journey renders a normalized profile with an uncataloged country without changing its data in either language', () => {
  for (const language of ['id', 'en']) {
    const h = harness(language);
    assert.equal(h.programs.some(program => program.country === 'philippines'), false, 'The Philippines exercises the country metadata fallback');
    const normalized = NM.normalizeState({
      profile: { name: 'Ayu & Raka', degree: 'S2', field: 'Urban studies', countries: ['philippines', 'japan'] }
    }, h.programs);
    const expectedProfile = JSON.parse(JSON.stringify(normalized.profile));
    assert.deepEqual(expectedProfile.countries, ['philippines', 'japan']);
    h.api.state.profile = normalized.profile;

    assert.doesNotThrow(() => h.api.navigate('home'), `${language}: a valid saved country must not crash Journey`);
    const goalChip = h.node('main').innerHTML.match(/<div class="goal-chip">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(goalChip, `${language}: the completed study profile remains visible`);
    assert.match(goalChip, new RegExp(language === 'en' ? 'Philippines, Japan' : 'Filipina, Jepang'));
    assert.match(goalChip, /Urban studies/);
    assert.equal(h.node('accountMenuName').textContent, 'Ayu & Raka');
    assert.deepEqual(JSON.parse(JSON.stringify(h.api.state.profile)), expectedProfile);
    assert.deepEqual(JSON.parse(h.saved.get(NM.STORAGE_KEY)).profile, expectedProfile);
  }
});

test('Get started opens study goals for an incomplete profile without resetting records or awarding XP', () => {
  for (const name of ['', 'Ayu']) {
    const h = harness();
    h.api.state.profile.name = name;
    const id = h.programs[0].id;
    NM.savePlan(h.api.state, id);
    h.api.state.plans[id].notes = 'Keep my preparation note.';
    NM.upsertTask(h.api.state, { title: 'Keep my task', planId: id });
    h.api.render();
    assert.equal(h.node('startButton').textContent, 'Get started', 'a name alone does not complete study goals');
    const before = JSON.stringify(h.api.state);
    const xp = NM.totalXP(h.api.state);
    h.action('start-journey');
    assert.equal(h.api.dialogType, 'profile');
    assert.equal(h.node('modal').open, true);
    assert.match(h.node('modal').innerHTML, /id="profileForm"/);
    assert.equal(JSON.stringify(h.api.state), before);
    assert.equal(NM.totalXP(h.api.state), xp);
  }
});

test('Continue opens discovery or the real saved-plan next step according to current preparation', () => {
  const h = harness();
  h.api.state.profile = { name: 'Ayu', degree: 'S2', field: 'Technology', countries: ['japan'] };
  h.api.render();
  assert.equal(h.node('startButton').textContent, 'Continue');
  const profile = JSON.stringify(h.api.state.profile);
  const initialXP = NM.totalXP(h.api.state);
  h.action('start-journey');
  assert.equal(h.api.view, 'explore');
  assert.equal(h.node('modal').open, false);
  assert.equal(NM.totalXP(h.api.state), initialXP);
  const id = h.programs[0].id;
  NM.savePlan(h.api.state, id);
  NM.toggleCheck(h.api.state, id, 'cv', true);
  h.api.state.plans[id].notes = 'My existing plan note.';
  const plan = JSON.stringify(h.api.state.plans[id]);
  const savedXP = NM.totalXP(h.api.state);
  h.api.render();
  h.action('start-journey');
  assert.equal(h.api.dialogType, 'plan');
  assert.equal(h.api.currentPlan, id);
  assert.match(h.node('modal').innerHTML, /My existing plan note\./);
  assert.equal(JSON.stringify(h.api.state.profile), profile);
  assert.equal(JSON.stringify(h.api.state.plans[id]), plan);
  assert.equal(NM.totalXP(h.api.state), savedXP);
});

test('the account-menu language action translates the header and menu while retaining planning data', () => {
  for (const complete of [false, true]) {
    const h = harness();
    h.api.state.profile = { name: 'Jepang', degree: complete ? 'S2' : '', field: complete ? 'Technology' : '', countries: ['japan'] };
    const id = h.programs[0].id;
    NM.savePlan(h.api.state, id);
    h.api.state.plans[id].notes = 'Jepang is my own note, not a translation key.';
    const profile = JSON.stringify(h.api.state.profile), plans = JSON.stringify(h.api.state.plans), awards = JSON.stringify(h.api.state.awards);
    h.api.render();
    h.node('profileDropdown').hidden = true;
    h.action('account-menu');
    assert.equal(h.node('profileDropdown').hidden, false);
    assert.match(h.node('profileDropdown').innerHTML, /id="languageButton"[^>]*data-action="language"[^>]*aria-label="Ganti ke Bahasa Indonesia">ID<\/button>/);
    const languageButton = { dataset: {}, closest(selector) { return selector === '#profileDropdown' ? h.node('profileDropdown') : null; } };
    h.api.onAction('language', languageButton);
    assert.equal(h.api.state.settings.language, 'id');
    assert.equal(h.node('profileDropdown').hidden, true);
    assert.equal(h.node('startButton').textContent, complete ? 'Lanjutkan' : 'Mulai');
    assert.match(h.node('profileDropdown').innerHTML, /id="languageButton"[^>]*aria-label="Switch to English">EN<\/button>/);
    assert.match(h.node('profileDropdown').innerHTML, /<span>Masuk<\/span>/);
    assert.match(h.node('profileDropdown').innerHTML, /<span>Keluar<\/span>/);
    h.action('account-menu');
    h.api.onAction('language', languageButton);
    assert.equal(h.node('startButton').textContent, complete ? 'Continue' : 'Get started');
    assert.match(h.node('profileDropdown').innerHTML, /<span>Log in<\/span>/);
    assert.match(h.node('profileDropdown').innerHTML, /<span>Log out<\/span>/);
    assert.equal(JSON.stringify(h.api.state.profile), profile);
    assert.equal(JSON.stringify(h.api.state.plans), plans);
    assert.equal(JSON.stringify(h.api.state.awards), awards);
    const persisted = JSON.parse(h.saved.get(NM.STORAGE_KEY));
    assert.equal(persisted.settings.language, 'en');
    assert.equal(persisted.plans[id].notes, 'Jepang is my own note, not a translation key.');
  }
});

function companionHarness(language = 'en') {
  const h = harness(language);
  const approved = {
    account: 'https://example.org/approved/majo-account.webp',
    explore: 'https://example.org/approved/majo-explore.webp',
    plans: 'https://example.org/approved/majo-plans.webp'
  };
  h.sandbox.ASSETS.majo = approved;
  h.api.state.profile = { name: 'Ayu', degree: 'S2', field: 'Technology', countries: ['japan'] };
  h.api.navigate('home');
  const pending = new Map();
  let nextTimer = 0;
  h.sandbox.setTimeout = (callback, delay) => { const id = ++nextTimer; pending.set(id, { callback, delay }); return id; };
  h.sandbox.clearTimeout = id => pending.delete(id);
  const classes = new Set();
  const companion = { offsetWidth: 220, classList: { add(value) { classes.add(value); }, remove(value) { classes.delete(value); } } };
  const moving = { innerHTML: 'Current Majo scene' }, holder = {};
  const button = {
    dataset: {}, isConnected: true,
    querySelector(selector) { return selector === '.majo-holder' ? holder : selector === '.majo-animated' ? moving : null; },
    closest(selector) { return selector === '.majo-companion' ? companion : null; }
  };
  const fireReset = () => {
    assert.equal(pending.size, 1, 'one finite reaction reset is pending');
    const [id, timer] = [...pending][0];
    assert.ok(timer.delay > 0 && timer.delay <= 5000, 'the greeting settles without an indefinite loop');
    pending.delete(id);
    timer.callback();
    assert.equal(pending.size, 0, 'the reset must not schedule another greeting');
  };
  return { h, approved, pending, classes, moving, button, fireReset };
}

test('Majo uses the approved hero illustrations and updates its message without replacing the bubble or granting XP', () => {
  for (const language of ['en', 'id']) {
    const c = companionHarness(language), { h } = c;
    assert.ok(h.node('main').innerHTML.includes(`src="${c.approved.explore}"`), 'the next-step hero uses the supplied discovery illustration');
    assert.match(h.node('main').innerHTML, /id="heroMessage" role="status" aria-live="polite"/);
    const bubble = h.node('heroBubble');
    bubble.innerHTML = '<span class="hero-speaker">Majo</span><span id="heroMessage">Current message</span>';
    bubble.textContent = 'Majo Current message';
    const bubbleMarkup = bubble.innerHTML, bubbleText = bubble.textContent, before = JSON.stringify(h.api.state);
    h.api.onAction('pet', c.button);
    assert.ok(c.moving.innerHTML.includes(`src="${c.approved.account}"`), 'the greeting reuses the supplied companion art');
    assert.doesNotMatch(c.moving.innerHTML, /<svg/);
    assert.equal(h.node('heroMessage').textContent, language === 'en' ? 'You’ve got this. I’m right here.' : 'Semangat! Aku di sini menemani.');
    assert.equal(bubble.innerHTML, bubbleMarkup);
    assert.equal(bubble.textContent, bubbleText, 'the speaker and surrounding bubble are not replaced by the reaction text');
    assert.equal(c.classes.has('is-reacting'), true);
    c.fireReset();
    assert.ok(c.moving.innerHTML.includes(`src="${c.approved.explore}"`), 'reset restores the real next-step illustration');
    assert.equal(h.node('heroMessage').textContent, language === 'en' ? 'Even a small step counts.' : 'Langkah kecilmu juga berarti.');
    assert.equal(c.classes.has('is-reacting'), false);
    assert.equal(JSON.stringify(h.api.state), before);
  }
});

test('Majo respects app and device reduced motion while keeping the text response available', () => {
  for (const preference of ['app', 'device']) {
    const c = companionHarness(), { h } = c;
    h.api.state.settings.reducedMotion = preference === 'app';
    h.sandbox.matchMedia = () => ({ matches: preference === 'device' });
    c.classes.add('is-reacting');
    const before = JSON.stringify(h.api.state);
    h.api.onAction('pet', c.button);
    assert.equal(c.classes.has('is-reacting'), false, `${preference} preference suppresses reaction motion`);
    assert.equal(h.node('heroMessage').textContent, 'You’ve got this. I’m right here.');
    c.fireReset();
    assert.equal(c.classes.has('is-reacting'), false);
    assert.equal(JSON.stringify(h.api.state), before);
  }
});

test('repeated Majo taps replace the pending reset and stale callbacks cannot update a disconnected or departed hero', () => {
  for (const staleReason of ['disconnected', 'different route']) {
    const c = companionHarness(), { h } = c;
    h.api.onAction('pet', c.button);
    const firstTimer = [...c.pending.keys()][0];
    h.api.onAction('pet', c.button);
    assert.equal(c.pending.size, 1, 'a second tap replaces the prior reset');
    assert.equal(c.pending.has(firstTimer), false);
    if (staleReason === 'disconnected') c.button.isConnected = false;
    else h.api.navigate('explore');
    h.node('heroMessage').textContent = 'A newly rendered message';
    c.moving.innerHTML = 'A newly rendered scene';
    c.fireReset();
    assert.equal(h.node('heroMessage').textContent, 'A newly rendered message', staleReason);
    assert.equal(c.moving.innerHTML, 'A newly rendered scene', staleReason);
  }
});
