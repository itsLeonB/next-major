import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Route } from '../../routes/__root';
import { Button, buttonVariants } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup, FieldSet, FieldLegend } from '../../components/ui/field';
import { Icon } from '../../components/icon';
import { Footer } from '../../components/footer';
import { cn } from '../../lib/utils';
import { DialogClose } from '../../components/ui/dialog';
import { LoginDialog, SignOutButton } from '../auth/login-dialog';
import { useStudent } from '../auth/auth-provider';
import { usePlanAccount, usePendingFocus } from '../plans/use-plan-account';
import { RewardFeedback } from '../plans/reward-feedback';
import { ProgressDialog } from '../plans/progress-dialog';
import { goalsQuery } from './goals.queries';
import { getGoals, saveProfile, savePreferences } from './goals.functions';
import { COUNTRY_IDS, FIELDS, profileInput, degreeName, type Profile, type Preferences } from './goals';
import countries from '../../../assets/countries.json';
import { PersonalCalendarDownload } from '../calendar/personal-calendar-download';

const control = 'h-auto min-h-[46px] appearance-none focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-offset-3 w-full min-w-0 max-w-full rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-[16px] leading-[1.55]';
const label = 'mb-[7px] block text-[14px] font-[650]';
const panel = 'min-w-0 rounded-2xl border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] backdrop-blur-[10px] backdrop-saturate-[104%] p-[25px] shadow-card [@media(420px<width<=700px)]:p-5 [@media(width<=420px)]:rounded-[13px] [@media(width<=420px)]:p-[18px]';
export const fieldNames = ['Technology & data', 'Engineering & science', 'Business & economics', 'Society & policy', 'Arts & design', 'Health & life sciences', 'Education & languages', 'Still exploring'];
export const fieldName = (field: string, lang: string) => lang === 'en' ? fieldNames[FIELDS.indexOf(field as typeof FIELDS[number])] ?? field : field;
export const countryName = (id: keyof typeof countries, lang: string) => lang === 'en' ? countries[id].en : countries[id].name;

export function GoalsHeader({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <section className="catalog-header relative isolate mb-6 grid min-h-[180px] grid-cols-[minmax(0,1fr)_154px] items-center gap-5 overflow-hidden rounded-[22px] border border-[#fffaf5] bg-[#ffefe1c7] bg-[linear-gradient(112deg,#ffffffb3,#ffffff14_72%)] px-7 py-[22px] shadow-[0_10px_28px_#5f412b13,inset_0_1px_0_#fff] [@media(width<=760px)]:grid-cols-[minmax(0,1fr)_82px] [@media(width<=760px)]:gap-[10px] [@media(width<=760px)]:p-[18px] [@media(width<=540px)]:mb-[22px] [@media(width<=540px)]:min-h-0">
    <img src="/assets/journey-hero-v14.webp" alt="" width="1800" height="600" className="pointer-events-none absolute inset-0 -z-10 size-full object-cover object-[85%_52%] opacity-[.48] mask-[linear-gradient(to_right,transparent_35%,black_86%)]"/>
    <div className="min-w-0 [@media(width<=540px)]:contents"><h1 className="text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.25] font-bold tracking-[-.035em] [@media(width<=540px)]:self-end">{title}</h1><p className="mt-[7px] text-muted-foreground [@media(width<=540px)]:col-start-1 [@media(width<=540px)]:row-start-2 [@media(width<=540px)]:mt-0 [@media(width<=540px)]:text-[15px]">{description}</p>{children && <div className="mt-4 [@media(width<=540px)]:col-span-full [@media(width<=540px)]:mt-[5px]">{children}</div>}</div>
    <img src="/assets/majo-v12/account.webp" alt="" width="144" height="144" className="motion-element w-full origin-[50%_85%] motion-safe:animate-[majo-account_3.2s_ease-in-out_1_both] [@media(width<=540px)]:col-start-2 [@media(width<=540px)]:row-span-2 [@media(width<=540px)]:row-start-1 [@media(width<=540px)]:h-[94px] [@media(width<=540px)]:object-contain"/>
  </section>;
}
export function StorageCopy() {
  const { lang } = Route.useSearch();
  return <p className="text-[14px] leading-[1.65] text-muted-foreground">{lang === 'en' ? 'Your signed-in Planner is saved on the server, not in this browser. Sign in on another device to load confirmed changes. An internet connection is required. A save succeeds only after the server confirms it.' : 'Planner akunmu tersimpan di server, bukan di browser ini. Masuk di perangkat lain untuk memuat perubahan yang sudah dikonfirmasi. Koneksi internet diperlukan. Penyimpanan berhasil hanya setelah server mengonfirmasi.'}</p>;
}
export function SavedPreferences() {
  const { sessionId } = useStudent();
  return sessionId ? <ApplyPreferences key={sessionId} sessionId={sessionId}/> : null;
}
function ApplyPreferences({ sessionId }: { sessionId: string }) {
  const query = useQuery(goalsQuery(sessionId));
  const navigate = useNavigate();
  const applied = useRef<number | null>(null);
  useEffect(() => {
    if (!query.data?.preferences.version || applied.current === query.data.preferences.version) return;
    const preferences = query.data.preferences;
    applied.current = preferences.version;
    void navigate({ to: '.', search: previous => ({ ...previous, lang: preferences.language, motion: preferences.reducedMotion ? 'off' : 'on' }), replace: true, resetScroll: false });
  }, [query.data, navigate]);
  return null;
}
export function AccountMenu() {
  const search = Route.useSearch();
  const { sessionId } = useStudent();
  const t = (id: string, en: string) => search.lang === 'en' ? en : id;
  return <div className="flex flex-col gap-4">
    {sessionId && <AccountIdentity sessionId={sessionId}/>}
    <DialogClose render={<Link to="/profile" search={search}/>}>{t('Akun saya', 'My account')}</DialogClose>
    <DialogClose render={<Link to="/settings" search={search}/>}>{t('Pengaturan', 'Settings')}</DialogClose>
    {sessionId ? <SignOutButton/> : <PublicPreferences/>}
  </div>;
}
function AccountIdentity({ sessionId }: { sessionId: string }) {
  const { lang } = Route.useSearch();
  const query = useQuery(goalsQuery(sessionId));
  return <><strong className="text-[18px] wrap-anywhere">{query.data?.profile.name || (lang === 'en' ? 'Your study profile' : 'Profil studimu')}</strong><ProgressDialog sessionId={sessionId}/></>;
}
function PublicPreferences() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  return <>
    <Link to="." search={{ ...search, lang: search.lang === 'en' ? 'id' : 'en' }}>{search.lang === 'en' ? 'Ganti ke Bahasa Indonesia' : 'Switch to English'}</Link>
    <Button variant="outline" aria-pressed={search.motion === 'off'} onClick={() => void navigate({ to: '.', search: previous => ({ ...previous, motion: search.motion === 'off' ? 'on' : 'off' }), resetScroll: false })}>{search.lang === 'en' ? 'Reduce motion' : 'Kurangi animasi'}</Button>
  </>;
}
function GoalsLoad({ sessionId, children }: { sessionId: string; children: (data: Awaited<ReturnType<typeof getGoals>>) => ReactNode }) {
  const { lang } = Route.useSearch();
  const query = useQuery(goalsQuery(sessionId));
  if (query.data) return children(query.data);
  if (query.isError) return <div role="alert"><p>{lang === 'en' ? 'Could not load your Planner. Check your connection and try again.' : 'Planner tidak dapat dimuat. Periksa koneksi lalu coba lagi.'}</p><Button variant="outline" onClick={() => void query.refetch()}>{lang === 'en' ? 'Try again' : 'Coba lagi'}</Button></div>;
  return <p role="status">{lang === 'en' ? 'Loading your Planner…' : 'Memuat Planner…'}</p>;
}
export function ProfilePage() {
  const search = Route.useSearch();
  const { sessionId, ready } = useStudent();
  const t = (id: string, en: string) => search.lang === 'en' ? en : id;
  return <>
    <GoalsHeader title={t('Akun saya', 'My account')} description={t('Kenalkan dirimu dan tentukan arah studimu.', 'Make this space yours and set your study goals.')}><Link to="/settings" search={search} className={buttonVariants({ variant: 'outline' })}>{t('Pengaturan', 'Settings')}</Link></GoalsHeader>
    {!ready ? <p role="status">{t('Memuat akun…', 'Loading account…')}</p> : sessionId ? <GoalsLoad sessionId={sessionId}>{data => <ProfileForm key={sessionId} initial={data.profile}/>}</GoalsLoad> : <section className={panel}><h2 className="mb-3 text-xl font-bold">{t('Masuk untuk menyimpan tujuan studimu.', 'Sign in to save your study goals.')}</h2><StorageCopy/><div className="mt-5"><LoginDialog trigger={<Button/>}>{t('Masuk', 'Sign in')}</LoginDialog></div></section>}
    <Footer language={search.lang} guideClassName="px-4 py-[10px]"/>
  </>;
}
function ProfileForm({ initial }: { initial: Profile }) {
  const search = Route.useSearch();
  const { lang } = search;
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const { sessionId, account, refresh } = usePlanAccount();
  const client = useQueryClient();
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, setPending] = useState(false);
  const focus = usePendingFocus(pending);
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState('');
  const [feedback, setFeedback] = useState<{ key: number; gained: number } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const change = (value: Partial<Profile>) => { setDraft(previous => ({ ...previous, ...value })); setInvalid(''); setError(''); setFeedback(null); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!sessionId || pending) return;
    const parsed = profileInput.safeParse({ ...draft, initiatingSessionId: sessionId });
    if (!parsed.success) {
      const key = String(parsed.error.issues[0]?.path[0] ?? 'name');
      setInvalid(key); setError(t('Periksa nama (1–60 karakter), jenjang, bidang (maksimal 100 karakter), dan negara pilihanmu.', 'Check your name (1–60 characters), degree, field (up to 100 characters), and destinations.'));
      form.current?.querySelector<HTMLElement>(`[name="${key}"]`)?.focus(); return;
    }
    const initiating = sessionId;
    focus.current = document.activeElement as HTMLElement;
    setPending(true); setError(''); setFeedback(null);
    try {
      const result = await saveProfile({ data: parsed.data });
      void refresh(initiating);
      if (account.current !== initiating) return;
      client.setQueryData(goalsQuery(initiating).queryKey, previous => previous ? { ...previous, profile: result.profile } : previous);
      setSaved(result.profile); setDraft(previous => ({ ...previous, version: result.profile.version }));
      if (result.status === 'conflict') setError(t('Profil berubah di sesi lain. Drafmu tetap ada. Periksa lalu tekan Simpan profil untuk menggantinya, atau Batalkan perubahan untuk memuat profil tersimpan.', 'Your profile changed in another session. Your draft is kept. Review it and press Save profile to replace it, or Discard changes to load the saved profile.'));
      else { setFeedback({ key: Date.now(), gained: result.gained }); }
    } catch {
      if (account.current === initiating) setError(t('Profil belum dikonfirmasi. Drafmu tetap ada. Periksa koneksi lalu coba simpan lagi.', 'The server has not confirmed your profile. Your draft is kept. Check your connection and try saving again.'));
    } finally { if (account.current === initiating) setPending(false); }
  };
  return <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(270px,.8fr)] items-start gap-6 [@media(width<=1120px)]:grid-cols-1 [@media(width<=700px)]:gap-[18px]">
    <section className={panel} aria-labelledby="profileHeading">
      <div className="mb-6 flex items-center gap-[14px]"><span className="grid size-[52px] shrink-0 place-items-center rounded-[15px] bg-[#fbeade] text-[19px] font-[750] text-[#954016]" aria-hidden="true">{saved.name ? saved.name.split(/\s+/).slice(0,2).map(part => Array.from(part)[0]).join('').toUpperCase() : <Icon name="user"/>}</span><div className="min-w-0"><h2 id="profileHeading" className="text-[21px] leading-[1.25] font-bold [@media(width<=420px)]:text-[19px] wrap-anywhere">{saved.name || t('Profil studimu', 'Your study profile')}</h2><p className="mt-1 text-[13px] text-muted-foreground">{t('Profil akunmu', 'Your account profile')}</p></div></div>
      <form ref={form} noValidate onSubmit={submit} aria-labelledby="profileHeading" aria-busy={pending}><FieldGroup className="block">
        {error && <p role="alert" id="profileError" className="mb-4 text-destructive">{error}</p>}
<Field className="block" data-invalid={invalid === 'name'} data-disabled={pending}>        <label className={label} htmlFor="profileName">{t('Nama panggilan', 'Preferred name')}</label><Input id="profileName" name="name" required autoComplete="nickname" maxLength={60} value={draft.name} onChange={event => change({ name: event.target.value })} className={control} disabled={pending} aria-invalid={invalid === 'name'} aria-describedby={invalid === 'name' ? 'profileError' : undefined}/></Field>
        <div className="mt-6 mb-4 border-t border-border pt-5"><h3 className="text-[17px] leading-[1.25] font-bold">{t('Tujuan studi', 'Study goals')}</h3><p className="mt-[6px] text-[13px] leading-[1.6] text-muted-foreground">{t('Pilihan ini membantu mengurutkan peluang. Kamu bisa mengubahnya kapan saja.', 'These choices help order your opportunities. You can change them anytime.')}</p></div>
        <div className="grid grid-cols-2 gap-[15px] [@media(420px<width<=700px)]:gap-3 [@media(width<=420px)]:grid-cols-1 [@media(width<=420px)]:gap-0 [&>div]:mb-[18px]">
          <Field className="block" data-invalid={invalid === 'degree'} data-disabled={pending}><label className={label} htmlFor="profileDegree">{t('Jenjang tujuan', 'Degree level')}</label><select id="profileDegree" name="degree" className={control} value={draft.degree} disabled={pending} aria-invalid={invalid === 'degree'} onChange={event => change({ degree: event.target.value as Profile['degree'] })}><option value="">{t('Belum ditentukan', 'Not decided yet')}</option>{['S1','S2','S3'].map(degree => <option key={degree} value={degree}>{lang === 'en' ? degreeName(degree, lang) : ({ S1: 'S1 · Sarjana', S2: 'S2 · Magister', S3: 'S3 · Doktor' }[degree])}</option>)}</select></Field>
          <Field className="block" data-invalid={invalid === 'field'} data-disabled={pending}><label className={label} htmlFor="profileField">{t('Bidang minat', 'Field of interest')}</label><select id="profileField" name="field" className={control} value={draft.field} disabled={pending} aria-invalid={invalid === 'field'} onChange={event => change({ field: event.target.value })}><option value="">{t('Pilih bidang', 'Choose a field')}</option>{FIELDS.map(field => <option key={field} value={field}>{fieldName(field, lang)}</option>)}{draft.field && !FIELDS.includes(draft.field as typeof FIELDS[number]) && <option value={draft.field}>{draft.field}</option>}</select></Field>
        </div>
        <FieldSet className="block" data-disabled={pending} data-invalid={invalid === 'countries'}><FieldLegend className="mb-[6px] text-[14px] font-[650]">{t('Negara tujuan', 'Destinations')} <span className="text-[13px] font-normal text-muted-foreground">{t('(opsional)', '(optional)')}</span></FieldLegend><p className="mb-[10px] text-[13px] text-muted-foreground wrap-anywhere">{draft.countries.length ? draft.countries.map(id => countryName(id, lang)).join(', ') : t('Terbuka untuk semua negara.', 'Open to all destinations.')}</p>
          <details className="rounded-[10px] border border-[#d8dedb]"><summary className="min-h-[46px] cursor-pointer rounded-[10px] p-3 text-[14px] font-semibold hover:bg-[#f2f6f2]">{t('Pilih negara tujuan', 'Choose destinations')}<span className="mt-[3px] ml-[18px] block text-[12px] font-normal text-muted-foreground">{draft.countries.length ? t(`${draft.countries.length} dipilih`, `${draft.countries.length} selected`) : t('Semua terbuka', 'Open to all')}</span></summary><FieldGroup className="grid grid-cols-2 gap-x-2 gap-y-[2px] px-3 py-[10px] [@media(width<=420px)]:grid-cols-1">{COUNTRY_IDS.map(id => <Field key={id} orientation="horizontal" className="contents" data-disabled={pending} data-invalid={invalid === 'countries'}><label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-[5px] px-1 py-[6px] text-[14px] hover:bg-[#edf3ef]"><input type="checkbox" name="countries" value={id} className="m-[3px_3px_3px_4px] size-[18px] shrink-0 accent-[#9b3515]" checked={draft.countries.includes(id)} disabled={pending} aria-invalid={invalid === 'countries'} aria-describedby={invalid === 'countries' ? 'profileError' : undefined} onChange={event => change({ countries: event.target.checked ? [...draft.countries, id] : draft.countries.filter(country => country !== id) })}/><span>{countryName(id, lang)}</span></label></Field>)}</FieldGroup><Button type="button" variant="ghost" disabled={pending || !draft.countries.length} onClick={() => change({ countries: [] })}>{t('Hapus pilihan negara', 'Clear destination choices')}</Button></details>
        </FieldSet>
        <p className="mt-3 text-[12px] leading-[1.6] text-muted-foreground">{t('Preferensi bukan penilaian kelayakan. Selalu periksa persyaratan resmi program.', 'Preferences do not determine eligibility. Always check the program’s official requirements.')}</p>
        <div className="mt-[22px] flex flex-wrap items-center gap-x-[18px] gap-y-2"><Button type="submit" disabled={pending}>{pending ? t('Menyimpan…', 'Saving…') : t('Simpan profil', 'Save profile')}</Button><Button type="button" variant="ghost" disabled={pending} onClick={() => { setDraft(saved); setError(''); setInvalid(''); setFeedback(null); form.current?.querySelector<HTMLInputElement>('[name=name]')?.focus(); }}>{t('Batalkan perubahan', 'Discard changes')}</Button></div>
        <p className="mt-[9px] min-h-[22px] text-[12px] leading-[1.6] text-muted-foreground" role="status">{t('Tekan Simpan. Tunggu konfirmasi server sebelum meninggalkan halaman.', 'Press Save. Wait for server confirmation before leaving this page.')}</p>
        {feedback && <RewardFeedback key={feedback.key} gained={feedback.gained} message={t('Profil tersimpan di server. Preferensi peluang diperbarui.', 'Profile saved on the server. Opportunity preferences updated.')}/>}
      </FieldGroup></form>
    </section>
    <section className={cn(panel, 'p-6')}><h2 className="mb-3 text-xl font-bold">{t('Akses akun', 'Account access')}</h2><StorageCopy/><div className="mt-5"><SignOutButton/></div><Link to="/settings" search={search} className="mt-6 inline-block py-2 text-primary underline underline-offset-3">{t('Buka pengaturan', 'Open settings')}</Link></section>
  </div>;
}
export function SettingsPage() {
  const search = Route.useSearch();
  const { sessionId } = useStudent();
  const t = (id: string, en: string) => search.lang === 'en' ? en : id;
  return <><GoalsHeader title={t('Pengaturan', 'Settings')} description={t('Atur kenyamanan tampilan dan simpan rencanamu di akun.', 'Adjust your display preferences and keep your plans in your account.')}><Link to="/profile" search={search} className={buttonVariants({ variant: 'outline' })}>{t('Akun saya', 'My account')}</Link></GoalsHeader>
    <div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(260px,.85fr)_minmax(0,1.2fr)] items-start gap-6 [@media(width<=960px)]:grid-cols-1 [@media(width<=960px)]:gap-5 [@media(width<=700px)]:gap-[18px]">
      <section className={cn(panel, 'p-[23px]')}><h2 className="mb-3 text-xl font-bold">{t('Kenyamanan', 'Preferences')}</h2>{sessionId ? <GoalsLoad sessionId={sessionId}>{data => <PreferencesForm key={sessionId} initial={data.preferences}/>}</GoalsLoad> : <><PublicPreferences/><p className="mt-3 text-[12px] text-muted-foreground">{t('Pengaturan publik berlaku untuk halaman ini. Masuk untuk menyimpannya di akun.', 'Public preferences apply to this page. Sign in to save them in your account.')}</p></>}</section>
      <section className={cn(panel, 'p-[23px]')}><h2 className="mb-3 text-xl font-bold">{t('Data & penyimpanan', 'Data & storage')}</h2><StorageCopy/><div className="mt-5 flex flex-wrap items-center gap-4 border-t border-border pt-4"><div className="min-w-40 flex-1"><h3 className="font-bold">{t('Target di kalender','Targets in your calendar')}</h3><p className="mt-1 text-[13px] leading-[1.8] text-muted-foreground">{t('Unduh target pribadi sebagai file .ics, lalu impor ke aplikasi kalender pilihanmu. Pengingat mengikuti aplikasi kalender tersebut.','Download personal targets as an .ics file, then import it into your preferred calendar app. Reminders are managed by that calendar app.')}</p></div>{sessionId ? <PersonalCalendarDownload key={sessionId} language={search.lang} filename={search.lang === 'en' ? 'NextMajor_Personal_Calendar.ics' : 'NextMajor_Kalender_Pribadi.ics'}>{t('Unduh .ics','Download .ics')}</PersonalCalendarDownload> : <LoginDialog trigger={<Button variant="outline"/>}>{t('Unduh .ics','Download .ics')}</LoginDialog>}</div><h3 className="mt-5 font-bold">{t('Tentang informasi peluang', 'About opportunity information')}</h3><p className="mt-2 text-[13px] leading-[1.8] text-muted-foreground">{t('Sumber resmi dan tanggal peninjauan tercantum pada setiap peluang. Periksa persyaratan dan pengumuman terbaru sebelum mendaftar. Logo milik institusi masing-masing; NextMajor tidak menyiratkan kemitraan.', 'Official sources and review dates appear on each opportunity. Check the latest requirements and announcements before applying. Logos belong to their institutions; NextMajor does not imply a partnership.')}</p></section>
    </div><Footer language={search.lang} guideClassName="px-4 py-[10px]"/></>;
}
function PreferencesForm({ initial }: { initial: Preferences }) {
  const { lang, motion } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const { sessionId, account, refresh } = usePlanAccount();
  const client = useQueryClient();
  const [draft, setDraft] = useState(() => initial.version ? initial : { ...initial, language: lang, reducedMotion: motion === 'off' });
  const [pending, setPending] = useState(false);
  const focus = usePendingFocus(pending);
  const [status, setStatus] = useState<'saved' | 'error' | 'conflict' | ''>('');
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!sessionId || pending) return;
    const initiating = sessionId;
    setPending(true); setStatus(''); focus.current = document.activeElement as HTMLElement;
    try {
      const result = await savePreferences({ data: { ...draft, initiatingSessionId: initiating } });
      void refresh(initiating);
      if (account.current !== initiating) return;
      client.setQueryData(goalsQuery(initiating).queryKey, previous => previous ? { ...previous, preferences: result.preferences } : previous);
      setDraft(previous => ({ ...previous, version: result.preferences.version })); setStatus(result.status);
    } catch { if (account.current === initiating) setStatus('error'); }
    finally { if (account.current === initiating) setPending(false); }
  };
  return <form onSubmit={submit} aria-label={t('Kenyamanan', 'Preferences')} aria-busy={pending}><FieldGroup className="block">
<Field className="block" data-disabled={pending}>    <label className={label} htmlFor="displayLanguage">{t('Bahasa tampilan', 'Display language')}</label><select id="displayLanguage" name="language" className={control} value={draft.language} disabled={pending} onChange={event => { setDraft(previous => ({ ...previous, language: event.target.value as Preferences['language'] })); setStatus(''); }}><option value="id">Bahasa Indonesia</option><option value="en">English</option></select></Field>
<Field className="contents" data-disabled={pending}>    <label className="mt-[15px] flex min-h-11 items-start gap-[10px] text-[14px] leading-[1.55]" htmlFor="reduceMotion"><input id="reduceMotion" name="reducedMotion" type="checkbox" className="m-[3px_3px_3px_4px] size-[18px] shrink-0 accent-[#9b3515]" checked={draft.reducedMotion} disabled={pending} onChange={event => { setDraft(previous => ({ ...previous, reducedMotion: event.target.checked })); setStatus(''); }}/><span><strong className="block text-[14px] font-[650]">{t('Kurangi animasi', 'Reduce motion')}</strong><small className="mt-1 block text-[12px] leading-[1.6] text-[#526174]">{t('Pengaturan gerak perangkat juga dihormati.', 'Your device’s motion preference is also respected.')}</small></span></label></Field>
    <Button className="mt-4" type="submit" disabled={pending}>{pending ? t('Menyimpan…', 'Saving…') : t('Simpan pengaturan', 'Save preferences')}</Button>
    <p className="mt-3 text-[12px] text-muted-foreground" role={status === 'error' || status === 'conflict' ? 'alert' : 'status'}>{status === 'saved' ? t('Pengaturan tersimpan di server.', 'Preferences saved on the server.') : status === 'conflict' ? t('Pengaturan berubah di sesi lain. Pilihanmu tetap ada. Tekan Simpan pengaturan untuk menggantinya.', 'Preferences changed in another session. Your choices are kept. Press Save preferences to replace them.') : status === 'error' ? t('Belum dikonfirmasi server. Pilihanmu tetap ada. Periksa koneksi lalu simpan lagi.', 'Not confirmed by the server. Your choices are kept. Check your connection and save again.') : t('Pengaturan berlaku setelah server mengonfirmasi penyimpanan.', 'Preferences apply after the server confirms the save.')}</p>
  </FieldGroup></form>;
}
