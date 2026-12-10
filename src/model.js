(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = 9;
  const STORAGE_KEY = 'nextmajor_journey_v7';
  const CHECKS = ['eligibility', 'cv', 'academic', 'statement', 'reference'];
  const LEVELS = [
    { name: 'Penjelajah', xp: 0 }, { name: 'Punya arah', xp: 30 },
    { name: 'Pencari peluang', xp: 80 }, { name: 'Perencana', xp: 125 },
    { name: 'Pembuka jalan', xp: 160 }
  ];
  const COUNTRY_IDS = ['japan','australia','uk','germany','korea','singapore','indonesia','usa','canada','china','hongkong','switzerland','france','netherlands','sweden','belgium','denmark','finland','norway','ireland','newzealand','malaysia','taiwan','brazil','argentina','chile','india','russia','italy','spain','saudiarabia','southafrica','hungary','turkey','international','austria','mexico','kazakhstan','uae','qatar','thailand','philippines','bahrain','colombia','czechia','israel','lebanon','luxembourg','macao','poland','portugal'];
  const obj = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const safeKey = key => typeof key === 'string' && /^[a-z0-9:_-]+$/i.test(key) && !['__proto__', 'prototype', 'constructor'].includes(key) && key.length <= 140;
  const ownPlan = (state, id) => safeKey(id) && Object.prototype.hasOwnProperty.call(state.plans, id) ? state.plans[id] : null;
  const str = (value, max = 500) => typeof value === 'string' ? value.slice(0, max) : '';
  const LIMITS = Object.freeze({ customPrograms: 200, tasks: 500, events: 500 });
  const owns = (value, key) => obj(value) && Object.prototype.hasOwnProperty.call(value, key);
  // Personal content remains plain text. Views must escape it at the HTML boundary.
  const text = (value, max = 2000) => str(value, max).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  const oneLine = (value, max = 180) => text(value, max).replace(/[\r\n\t]+/g, ' ').trim();
  const personalId = (id, prefix) => safeKey(id) && new RegExp('^' + prefix + '-[a-z0-9-]+$').test(id);
  const validTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  let idSequence = 0;
  function newId(prefix, exists) {
    let id;
    do {
      const random = typeof globalThis.crypto?.randomUUID === 'function' ? globalThis.crypto.randomUUID() : Date.now().toString(36) + '-' + (++idSequence).toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      id = prefix + '-' + random;
    } while (exists(id));
    return id;
  }
  function safeURL(value) {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value !== 'string') return false;
    const candidate = value.trim();
    if (!candidate) return '';
    if (candidate.length > 2000 || /[\u0000-\u0020\u007f]/.test(candidate) || !/^https?:\/\//i.test(candidate)) return false;
    try {
      const url = new URL(candidate);
      return ['https:', 'http:'].includes(url.protocol) && url.hostname && !url.username && !url.password ? url.href : false;
    } catch (_) { return false; }
  }
  function customProgram(value, id) {
    if (!obj(value) || !personalId(id, 'manual') || !['university', 'scholarship'].includes(value.type)) return false;
    const name = oneLine(value.name), url = safeURL(value.url);
    if (!name || url === false) return false;
    const levels = Array.isArray(value.levels) ? [...new Set(value.levels.filter(level => ['S1', 'S2', 'S3'].includes(level)))] : [];
    return {
      id, type: value.type, name, provider: oneLine(value.provider, 200) || name,
      country: COUNTRY_IDS.includes(value.country) ? value.country : 'international',
      levels: levels.length ? levels : ['S1', 'S2', 'S3'], url,
      summary: text(value.summary), cardSummary: text(value.summary), custom: true, logo: '',
      fundingTag: 'Ditambahkan olehmu', funding: 'Belum ditentukan. Periksa informasi penyelenggara.',
      requirements: [], studyType: '', note: '',
      en: { fundingTag: 'Added by you', funding: 'Not specified. Check the provider’s information.' }
    };
  }
  function linkedPlan(state, id) {
    return safeKey(id) && (owns(state.plans, id) || owns(state.customPrograms, id)) ? id : '';
  }
  function taskRecord(value, id, state) {
    if (!obj(value) || !personalId(id, 'task')) return false;
    const title = oneLine(value.title), dueDate = value.dueDate === undefined || value.dueDate === null ? '' : value.dueDate;
    if (!title || (dueDate !== '' && !isValidDate(dueDate))) return false;
    return { id, title, planId: linkedPlan(state, value.planId), dueDate, completed: value.completed === true, notes: text(value.notes) };
  }
  function eventRecord(value, id, state) {
    if (!obj(value) || !personalId(id, 'event')) return false;
    const title = oneLine(value.title), date = value.date, endDate = value.endDate || date, url = safeURL(value.url);
    if (!title || !isValidDate(date) || !isValidDate(endDate) || endDate < date || url === false) return false;
    const allDay = value.allDay !== false;
    const time = allDay ? '' : value.time;
    const endTime = allDay ? '' : (value.endTime || time);
    if (!allDay && (!validTime(time) || !validTime(endTime) || (date === endDate && endTime < time))) return false;
    return { id, title, date, endDate, time, endTime, allDay, planId: linkedPlan(state, value.planId), location: oneLine(value.location, 200), notes: text(value.notes), url };
  }
  function isValidDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    if (y < 1900 || y > 2200) return false;
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }
  function defaultState() {
    return { version: VERSION, profile: { name: '', degree: '', field: '', countries: [] }, plans: {}, customPrograms: {}, tasks: [], events: [], awards: {}, compared: false, settings: { reducedMotion: false, language: 'en' }, lastView: 'home' };
  }
  function normalizeState(raw, programs = []) {
    const state = defaultState();
    if (!obj(raw)) return state;
    if (obj(raw.profile)) {
      state.profile.name = str(raw.profile.name, 60).trim();
      state.profile.degree = ['S1', 'S2', 'S3'].includes(raw.profile.degree) ? raw.profile.degree : '';
      state.profile.field = str(raw.profile.field, 100).trim();
      state.profile.countries = Array.isArray(raw.profile.countries) ? [...new Set(raw.profile.countries.filter(x => COUNTRY_IDS.includes(x)))].slice(0, COUNTRY_IDS.length) : [];
    }
    const validIds = new Set(programs.map(p => p.id));
    if (obj(raw.customPrograms)) for (const [id, value] of Object.entries(raw.customPrograms)) {
      if (Object.keys(state.customPrograms).length >= LIMITS.customPrograms) break;
      if (validIds.has(id)) continue;
      const item = customProgram(value, id);
      if (!item) continue;
      state.customPrograms[id] = item;
      validIds.add(id);
    }
    if (obj(raw.plans)) for (const [id, value] of Object.entries(raw.plans)) {
      if (!safeKey(id) || !validIds.has(id) || !obj(value)) continue;
      const checks = Object.fromEntries(CHECKS.map(k => [k, obj(value.checks) && value.checks[k] === true]));
      const submittedAt = isValidDate(value.submittedAt) && value.submittedAt <= localToday() ? value.submittedAt : '';
      state.plans[id] = {
        archived: value.archived === true, checks,
        targetDate: isValidDate(value.targetDate) ? value.targetDate : '',
        notes: str(value.notes, 5000),
        stage: value.stage === 'submitted' && submittedAt ? 'submitted' : (value.stage === 'preparing' || Object.values(checks).some(Boolean) ? 'preparing' : 'saved'),
        submittedAt, savedAt: str(value.savedAt, 30)
      };
    }
    if (obj(raw.awards)) for (const [key, value] of Object.entries(raw.awards)) {
      if (!obj(value) || !safeKey(key)) continue;
      if (!Number.isInteger(value.points) || value.points < 0 || value.points > 100) continue;
      state.awards[key] = { points: value.points, label: str(value.label, 140), at: str(value.at, 30) };
    }
    // A restored personal opportunity always has a usable plan; existing plans
    // retain their archived/submission/checklist state unchanged.
    for (const id of Object.keys(state.customPrograms)) if (!owns(state.plans, id)) savePlan(state, id);
    for (const [key, normalize] of [['tasks', taskRecord], ['events', eventRecord]]) {
      if (!Array.isArray(raw[key])) continue;
      const seen = new Set();
      for (const value of raw[key]) {
        if (state[key].length >= LIMITS[key]) break;
        if (!obj(value) || seen.has(value.id)) continue;
        const item = normalize(value, value.id, state);
        if (item) { state[key].push(item); seen.add(item.id); }
      }
    }
    state.compared = raw.compared === true;
    state.settings.reducedMotion = obj(raw.settings) && raw.settings.reducedMotion === true;
    state.settings.language = obj(raw.settings) && raw.settings.language === 'en' ? 'en' : 'id';
    state.lastView = ['home', 'explore', 'calendar', 'plans', 'support', 'profile', 'settings'].includes(raw.lastView) ? raw.lastView : 'home';
    return state;
  }
  function allPrograms(state, programs = []) {
    const catalog = Array.isArray(programs) ? programs : [];
    const ids = new Set(catalog.map(p => p.id));
    const personal = obj(state?.customPrograms) ? Object.entries(state.customPrograms).map(([id, p]) => customProgram(p, id)).filter(p => p && !ids.has(p.id)) : [];
    return [...catalog, ...personal];
  }
  function upsertCustomProgram(state, input, id) {
    if (!obj(state) || !obj(state.customPrograms) || !obj(state.plans) || !obj(input)) return false;
    const editing = id !== undefined && id !== null && id !== '';
    if (editing && !owns(state.customPrograms, id)) return false;
    if (!editing && Object.keys(state.customPrograms).length >= LIMITS.customPrograms) return false;
    const key = editing ? id : newId('manual', value => owns(state.customPrograms, value) || owns(state.plans, value));
    const item = customProgram(editing ? { ...state.customPrograms[key], ...input } : input, key);
    if (!item) return false;
    state.customPrograms[key] = item;
    if (!owns(state.plans, key)) savePlan(state, key);
    return item;
  }
  function upsertPersonal(state, key, prefix, normalize, input, id) {
    if (!obj(state) || !Array.isArray(state[key]) || !obj(input)) return false;
    const editing = id !== undefined && id !== null && id !== '';
    const index = editing ? state[key].findIndex(item => item.id === id) : -1;
    if ((editing && index < 0) || (!editing && state[key].length >= LIMITS[key])) return false;
    const identity = editing ? id : newId(prefix, value => state[key].some(item => item.id === value));
    const item = normalize(editing ? { ...state[key][index], ...input } : input, identity, state);
    if (!item) return false;
    if (editing) state[key][index] = item; else state[key].push(item);
    return item;
  }
  const upsertTask = (state, input, id) => upsertPersonal(state, 'tasks', 'task', taskRecord, input, id);
  const upsertEvent = (state, input, id) => upsertPersonal(state, 'events', 'event', eventRecord, input, id);
  function deletePersonal(state, key, id) {
    if (!obj(state) || !Array.isArray(state[key]) || !safeKey(id)) return false;
    const index = state[key].findIndex(item => item.id === id);
    if (index < 0) return false;
    state[key].splice(index, 1);
    return true;
  }
  const deleteTask = (state, id) => deletePersonal(state, 'tasks', id);
  const deleteEvent = (state, id) => deletePersonal(state, 'events', id);
  const profileComplete = s => !!(s.profile.degree && s.profile.field);
  const activePlans = s => Object.entries(s.plans).filter(([, p]) => !p.archived).map(([id, p]) => ({ id, ...p }));
  const totalXP = s => Object.values(s.awards).reduce((sum, a) => sum + a.points, 0);
  const completedChecks = p => CHECKS.filter(k => p.checks[k]).length;
  const ready = p => CHECKS.every(k => p.checks[k]);
  function award(state, key, points, label) {
    if (!safeKey(key)) return false;
    if (Object.prototype.hasOwnProperty.call(state.awards, key)) return false;
    if (!Number.isInteger(points) || points <= 0 || points > 100) return false;
    state.awards[key] = { points, label, at: new Date().toISOString() };
    return true;
  }
  function savePlan(state, id) {
    if (!safeKey(id) || !/^[a-z0-9-]+$/.test(id)) return false;
    if (Object.prototype.hasOwnProperty.call(state.plans, id)) { state.plans[id].archived = false; return state.plans[id]; }
    state.plans[id] = { archived: false, checks: Object.fromEntries(CHECKS.map(k => [k, false])), targetDate: '', notes: '', stage: 'saved', submittedAt: '', savedAt: new Date().toISOString() };
    return state.plans[id];
  }
  function toggleCheck(state, id, key, checked) {
    const p = ownPlan(state, id);
    if (!p || !CHECKS.includes(key)) return false;
    p.checks[key] = checked === true;
    if (p.stage !== 'submitted') p.stage = Object.values(p.checks).some(Boolean) ? 'preparing' : 'saved';
    if (checked === true) return award(state, `check:${id}:${key}`, key === 'eligibility' ? 25 : 10, key === 'eligibility' ? 'Syarat sudah dipelajari' : 'Satu persiapan selesai');
    return false;
  }
  function setTarget(state, id, date) {
    const p = ownPlan(state, id);
    if (!p || (date !== '' && !isValidDate(date))) return false;
    p.targetDate = date;
    if (date) award(state, `target:${id}`, 15, 'Target pribadi ditentukan');
    return true;
  }
  function submitPlan(state, id, date) {
    const p = ownPlan(state, id);
    if (!p || !isValidDate(date) || date > localToday()) return false;
    p.stage = 'submitted'; p.submittedAt = date;
    award(state, `submit:${id}`, 50, 'Pengiriman aplikasi tercatat');
    return true;
  }
  function milestones(state) {
    const plans = activePlans(state);
    return [
      profileComplete(state),
      plans.some(p => p.checks.eligibility),
      plans.some(p => ready(p)),
      plans.some(p => p.stage === 'submitted')
    ];
  }
  function nextAction(state, programs = [], today = localToday()) {
    const plans = activePlans(state);
    const active = plans.filter(p => p.stage !== 'submitted');
    if (!plans.length) return profileComplete(state)
      ? { kind: 'explore', title: 'Temukan peluang pertamamu', description: 'Cari beasiswa atau kampus yang sejalan dengan tujuanmu.', button: 'Jelajahi peluang', pose: 'search' }
      : { kind: 'profile', title: 'Mimpi besar. Mulai dari satu langkah.', description: 'Tentukan arah studimu, temukan peluang, lalu siapkan aplikasinya. Majo menemanimu satu per satu.', button: 'Tentukan tujuan studi', pose: 'wave' };
    if (!active.length) return { kind: 'submitted', title: 'Satu langkah besar sudah kamu ambil.', description: 'Pengirimanmu sudah tercatat. Pantau portal resmi dan siapkan langkah berikutnya.', button: 'Lihat pengiriman', pose: 'celebrate' };
    const overdue = active.filter(p => p.targetDate && p.targetDate < today).sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0];
    if (overdue) return { kind: 'overdue', id: overdue.id, title: 'Yuk, atur ulang langkahmu.', description: 'Ada target pribadi yang lewat. Sesuaikan jadwalnya dan lanjutkan dari tugas yang paling ringan.', button: 'Tinjau target', pose: 'rest' };
    const p = active.sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999'))[0];
    const name = allPrograms(state, programs).find(x => x.id === p.id)?.name || 'pilihanmu';
    if (!p.checks.eligibility) return { kind: 'plan', id: p.id, title: 'Kenali syaratnya. Mantapkan pilihanmu.', description: `Mulai dari persyaratan resmi ${name}. Catat hal yang perlu kamu siapkan.`, button: 'Pelajari persyaratan', pose: 'search' };
    if (!ready(p)) return { kind: 'plan', id: p.id, title: 'Sedikit lebih siap, setiap hari.', description: `${name}: ${completedChecks(p)} dari ${CHECKS.length} langkah persiapan selesai. Pilih satu tugas berikutnya.`, button: 'Lanjutkan persiapan', pose: 'study' };
    if (!p.targetDate) return { kind: 'plan', id: p.id, title: 'Persiapanmu siap punya tanggal.', description: 'Tentukan target pribadi setelah mengecek jadwal resmi. Beri dirimu waktu untuk meninjau aplikasi.', button: 'Atur target pribadi', pose: 'plan' };
    return { kind: 'submit', id: p.id, title: 'Siap untuk langkah berikutnya?', description: 'Tinjau kembali berkasmu, kirim di portal resmi, lalu catat pengirimannya di sini.', button: 'Tinjau aplikasi', pose: 'plan' };
  }
  function localToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,'); }
  function foldLine(s) {
    const chunks = []; let chunk = ''; let length = 0;
    for (const char of s) { const bytes = new TextEncoder().encode(char).length; if (length + bytes > 72) { chunks.push(chunk); chunk = ' '; length = 1; } chunk += char; length += bytes; }
    chunks.push(chunk); return chunks.join('\r\n');
  }
  function toICS(state, programs, now = new Date(), language = state.settings?.language || 'id') {
    const en = language === 'en';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NextMajor//Personal study plans//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + (en ? 'NextMajor personal targets' : 'Target pribadi NextMajor')];
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    for (const p of activePlans(state).filter(p => p.stage !== 'submitted' && isValidDate(p.targetDate))) {
      const program = allPrograms(state, programs).find(x => x.id === p.id); if (!program) continue;
      const next = new Date(`${p.targetDate}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
      lines.push('BEGIN:VEVENT', `UID:nextmajor-${p.id}-${p.targetDate}@nextmajor.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${p.targetDate.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`, `SUMMARY:${icsEscape((en ? 'Personal target: ' : 'Target pribadi: ') + program.name)}`, `DESCRIPTION:${icsEscape((en ? 'Personal preparation target, not an official deadline.\nSource: ' : 'Target persiapan pribadi, bukan tenggat resmi.\nSumber: ') + program.url + (p.notes ? (en ? '\nNotes: ' : '\nCatatan: ') + p.notes : ''))}`, 'END:VEVENT');
    }
    lines.push('END:VCALENDAR'); return lines.map(foldLine).join('\r\n') + '\r\n';
  }
  return { VERSION, STORAGE_KEY, CHECKS, LEVELS, COUNTRY_IDS, LIMITS, defaultState, normalizeState, allPrograms, upsertCustomProgram, upsertTask, deleteTask, upsertEvent, deleteEvent, profileComplete, activePlans, totalXP, completedChecks, ready, award, savePlan, toggleCheck, setTarget, submitPlan, milestones, nextAction, isValidDate, localToday, toICS };
});
