import { z } from 'zod';
import countries from '../../../assets/countries.json';
import { sessionInput, preparationProgress, type Checks, type PlanState } from '../plans/preparation';

export const COUNTRY_IDS = Object.keys(countries) as [keyof typeof countries, ...(keyof typeof countries)[]];
export const FIELDS = ['Teknologi & data', 'Teknik & sains', 'Bisnis & ekonomi', 'Sosial & kebijakan', 'Seni & desain', 'Kesehatan & kehidupan', 'Pendidikan & bahasa', 'Masih menjelajah'] as const;
const version = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 1);
export const profileInput = sessionInput.extend({
  version, name: z.string().trim().min(1).max(60), degree: z.enum(['', 'S1', 'S2', 'S3']),
  field: z.string().trim().max(100),
  countries: z.array(z.enum(COUNTRY_IDS)).max(COUNTRY_IDS.length).refine(ids => new Set(ids).size === ids.length),
}).strict();
export const preferencesInput = sessionInput.extend({ version, language: z.enum(['id', 'en']), reducedMotion: z.boolean() }).strict();
export type Profile = Pick<z.infer<typeof profileInput>, 'name' | 'degree' | 'field' | 'countries' | 'version'>;
export type Preferences = Pick<z.infer<typeof preferencesInput>, 'language' | 'reducedMotion' | 'version'>;
export const emptyProfile: Profile = { name: '', degree: '', field: '', countries: [], version: 0 };
export const defaultPreferences: Preferences = { language: 'en', reducedMotion: false, version: 0 };
export const profileComplete = (profile: Pick<Profile, 'degree' | 'field'>) => Boolean(profile.degree && profile.field);
export const degreeName = (degree: string, lang: string) => lang === 'en' ? ({ S1: 'Bachelor’s', S2: 'Master’s', S3: 'PhD' }[degree] ?? degree) : degree;
export function preferenceReasons(opportunity: { levels: string[]; countryID: string }, profile: Pick<Profile, 'degree' | 'countries'>, language: 'id' | 'en') {
  return [
    profile.degree && opportunity.levels.includes(profile.degree) ? (language === 'en' ? 'Degree level ' : 'Jenjang ') + degreeName(profile.degree, language) : '',
    profile.countries.includes(opportunity.countryID as Profile['countries'][number]) ? language === 'en' ? 'Your preferred destination' : 'Negara pilihanmu' : '',
  ].filter(Boolean);
}
export const preferenceScore = (opportunity: { levels: string[]; countryID: string }, profile: Pick<Profile, 'degree' | 'countries'>) => preferenceReasons(opportunity, profile, 'id').length;

export type JourneyPlan = { id: string; archived: boolean; state: PlanState; checks: Checks; source: { name: string }; targetDate?: string };
export function nextStep(profile: Pick<Profile, 'degree' | 'field'>, plans: JourneyPlan[], today: string) {
  const visible = plans.filter(plan => !plan.archived);
  const active = visible.filter(plan => plan.state !== 'submitted');
  if (!visible.length) return { kind: profileComplete(profile) ? 'explore' as const : 'profile' as const, plan: null };
  if (!active.length) return { kind: 'submitted' as const, plan: visible[0] };
  const dated = [...active].sort((a, b) => (a.targetDate || '9999').localeCompare(b.targetDate || '9999'));
  const plan = dated[0];
  if (plan.targetDate && plan.targetDate < today) return { kind: 'overdue' as const, plan };
  const progress = preparationProgress(plan.checks, plan.state);
  return { kind: !plan.checks.eligibility ? 'requirements' as const : !progress.ready ? 'preparation' as const : !plan.targetDate ? 'target' as const : 'submit' as const, plan };
}
