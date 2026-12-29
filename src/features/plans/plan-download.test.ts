import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { planSummary, essayTemplate } from './plan-download';
const plan = {
  id: 'plan-one',
  source: {
    name: 'Japanese Government (MEXT) Scholarship',
    type: 'scholarship' as const,
    url: 'https://www.studyinjapan.go.jp/en/planning/scholarships/mext-scholarships/',
  },
  country: { id: 'Jepang', en: 'Japan' },
  isPrivate: false,
  state: 'preparing' as const,
  targetDate: '2026-07-15',
  submittedAt: '',
  checks: { eligibility: true, cv: false, academic: false, statement: false, reference: false },
  notes: '日本語, notes; path\\file\nSecond line.',
};
const tasks = [
  { planId: plan.id, title: 'Ask for a reference', dueDate: '2026-07-14', completed: false },
  { planId: 'other-plan', title: 'Must not appear', dueDate: '', completed: false },
];
for (const lang of ['en'] as const)
  test(`Plan summary and essay bytes match the static Catalog downloads: ${lang}`, () => {
    const root = 'tests/reference/downloads/';
    expect(planSummary(plan, tasks)).toBe(readFileSync(root + 'NextMajor_Plan_mext.txt', 'utf8'));
    expect(essayTemplate).toBe(readFileSync(root + 'NextMajor_Essay_Outline.txt', 'utf8'));
  });
test('submitted/private summaries retain local date-only context and user text without translating or interpreting it', () => {
  const privatePlan = {
    ...plan,
    isPrivate: true,
    state: 'submitted' as const,
    submittedAt: '2028-02-29',
    targetDate: '',
    source: { ...plan.source, url: '' },
    notes: '<b>Jepang</b>\r\n日本語, notes; path\\file',
  };
  const text = planSummary(privatePlan, [{ ...tasks[0], completed: true }]);
  expect(text).toContain('Status: Submission recorded on 29 Feb 2028');
  expect(text).toContain('Personal target: Not set (not an official deadline)');
  expect(text).toContain('Your source: Not added');
  expect(text).toContain('[x] Ask for a reference · 14 Jul 2026');
  expect(text).toContain('<b>Jepang</b>\r\n日本語, notes; path\\file');
  expect(planSummary({ ...privatePlan, notes: '' }, [])).toContain('No notes yet.');
});
