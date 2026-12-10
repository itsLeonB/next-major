import { z } from 'zod';
import { planInput } from './preparation';

export function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '2200-12-31') return false;
  const [year, month, day] = value.split('-').map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return month >= 1 && month <= 12 && day >= 1 && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}
export function localDay(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (name: string) => parts.find(part => part.type === name)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
const timeZone = z.string().min(1).max(100).refine(value => {
  // Named zones retain daylight-saving rules; never accept a client-supplied "today".
  if (value.startsWith('+') || value.startsWith('-')) return false;
  try { localDay(value); return true; } catch { return false; }
});
const dateOnly = z.string().refine(isValidDate, 'Choose a valid date between 1900 and 2200');
export const lifecycleChange = z.discriminatedUnion('action', [
  z.object({ action: z.literal('target'), targetDate: z.union([z.literal(''), dateOnly]) }).strict(),
  z.object({ action: z.literal('submit'), submittedAt: dateOnly, timeZone, confirmed: z.literal(true) }).strict(),
  z.object({ action: z.literal('undo') }).strict(),
  z.object({ action: z.literal('archive'), archived: z.boolean() }).strict(),
]);
export type LifecycleChange = z.infer<typeof lifecycleChange>;
export const lifecycleInput = z.discriminatedUnion('action', [
  lifecycleChange.options[0].extend(planInput.shape), lifecycleChange.options[1].extend(planInput.shape),
  lifecycleChange.options[2].extend(planInput.shape), lifecycleChange.options[3].extend(planInput.shape),
]);
export function canSubmit(date: string, timeZone: string, now = new Date()) {
  try { return isValidDate(date) && date <= localDay(timeZone, now); } catch { return false; }
}
export function displayPlanDate(value: string, language: 'id' | 'en') {
  if (!isValidDate(value)) return language === 'en' ? 'Not set' : 'Belum ditentukan';
  const [year, month, day] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
}
