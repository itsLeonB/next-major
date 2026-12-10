'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const NM = require('../src/model.js');

// Test the production summary renderer against the real preparation model.
// Browser sizing, focus and icon appearance are verified in the browser pass.
function accountSummary(language = 'en') {
  const state = NM.defaultState();
  const sandbox = {
    state, NM, view: 'home', storageAvailable: true, ASSETS: {},
    location: { protocol: 'file:', origin: 'null' },
    language: () => language,
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    icon: name => `<svg data-icon="${name}" aria-hidden="true"></svg>`,
    levelInfo: () => ({ level: 4, xp: 160, current: { xp: 160, name: 'Ready for the next step' }, next: null, percent: 100 })
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/account-ui.js'), 'utf8') + '\nthis.renderSummary = accountMenuHTML;', sandbox);
  return { state, render: sandbox.renderSummary };
}

test('compact profile summary counts current preparation milestones independently of past XP', () => {
  const h = accountSummary();
  h.state.awards = { 'past:award': { points: 160, label: 'Recorded achievement', at: '2026-12-08T00:00:00Z' } };
  assert.match(h.render(), /aria-label="0 of 4 milestones earned">0\/4<\/span>/);
  h.state.profile = { name: 'Ayu', degree: 'S2', field: 'Technology', countries: ['japan'] };
  NM.savePlan(h.state, 'mext');
  NM.toggleCheck(h.state, 'mext', 'eligibility', true);
  assert.match(h.render(), /aria-label="2 of 4 milestones earned">2\/4<\/span>/);
  NM.toggleCheck(h.state, 'mext', 'eligibility', false);
  assert.match(h.render(), /aria-label="1 of 4 milestones earned">1\/4<\/span>/);
  assert.ok(NM.totalXP(h.state) >= 160, 'earned XP remains while current readiness can change');
});

test('short auth labels keep visible icons, names and real normal-link navigation in both languages', () => {
  for (const [language, loginLabel, logoutLabel] of [['en', 'Log in', 'Log out'], ['id', 'Masuk', 'Keluar']]) {
    const h = accountSummary(language);
    const before = JSON.stringify(h.state);
    const html = h.render();
    for (const [kind, label, path] of [['login', loginLabel, 'signin'], ['logout', logoutLabel, 'signout']]) {
      const link = html.match(new RegExp(`<a class="profile-${kind}"([^>]+)>([\\s\\S]*?)<\\/a>`));
      assert.ok(link);
      assert.match(link[1], new RegExp(`/${path}-with-chatgpt\\?return_to=`));
      assert.match(link[1], /target="_blank" rel="noopener noreferrer"/);
      assert.doesNotMatch(link[1], /data-action/);
      assert.match(link[2], new RegExp(`data-icon="${kind}" aria-hidden="true"`));
      assert.ok(link[2].includes(`<span>${label}</span>`));
    }
    assert.equal(JSON.stringify(h.state), before, 'showing account actions must not alter local data or infer a session');
  }
});
