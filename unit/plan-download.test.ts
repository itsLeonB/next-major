import { test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { planSummary, essayTemplate } from '../src/features/plans/plan-download';
const plan = { id: 'plan-one',source: { name: 'MEXT Scholarship',type: 'scholarship' as const,url: 'https://www.studyinjapan.go.jp/en/planning/scholarships/mext-scholarships/' },country: { id: 'Jepang',en: 'Japan' },isPrivate: false,state: 'preparing' as const,targetDate: '2026-07-15',submittedAt: '',checks: { eligibility: true,cv: false,academic: false,statement: false,reference: false },notes: '日本語, notes; path\\file\nSecond line.' };
const tasks = [{ planId: plan.id,title: 'Ask for a reference',dueDate: '2026-07-14',completed: false },{ planId: 'other-plan',title: 'Must not appear',dueDate: '',completed: false }];
for (const lang of ['id','en'] as const) test(`Plan summary and essay bytes match the actual pre-port downloads: ${lang}`, () => {
  const root = 'tests/reference/downloads/';
  expect(planSummary(plan,tasks,lang)).toBe(readFileSync(root + (lang === 'en' ? 'NextMajor_Plan_mext.txt' : 'NextMajor_Rencana_mext.txt'),'utf8'));
  expect(essayTemplate[lang]).toBe(readFileSync(root + (lang === 'en' ? 'NextMajor_Essay_Outline.txt' : 'NextMajor_Kerangka_Esai.txt'),'utf8'));
});
test('submitted/private summaries retain local date-only context and user text without translating or interpreting it', () => {
  const privatePlan = { ...plan,isPrivate: true,state: 'submitted' as const,submittedAt: '2028-02-29',targetDate: '',source: { ...plan.source,url: '' },notes: '<b>Jepang</b>\r\n日本語, notes; path\\file' };
  const text = planSummary(privatePlan,[{ ...tasks[0],completed: true }],'en');
  expect(text).toContain('Status: Submission recorded on 29 Feb 2028');
  expect(text).toContain('Personal target: Not set (not an official deadline)');
  expect(text).toContain('Your source: Not added');
  expect(text).toContain('[x] Ask for a reference · 14 Jul 2026');
  expect(text).toContain('<b>Jepang</b>\r\n日本語, notes; path\\file');
  expect(planSummary({ ...privatePlan,notes: '' },[],'id')).toContain('Belum ada catatan.');
});
