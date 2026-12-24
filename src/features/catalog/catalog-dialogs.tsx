import { Alert } from '../../components/ui/alert';
import { useRef, type ReactNode, type RefObject } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Route as RootRoute } from '../../routes/__root';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogClose } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { opportunityQuery, comparisonQuery } from './catalog.queries';
import { degreeText, Logo, rankings } from './catalog-display';
import type { Language } from './source';
import type { PublicOpportunity } from '../../db/catalog.server';
import { SavePlanButton } from '../plans/save-button';
import { ComparisonSave } from '../plans/comparison-save';
import { useStudent } from '../auth/auth-provider';
import { goalsQuery } from '../goals/goals.queries';
import { emptyProfile, preferenceReasons } from '../goals/goals';

export function CatalogModal({ title, description, language, children, footer, wide = false, finalFocus, className, initialFocus, feedback }: { feedback?: ReactNode; initialFocus?: RefObject<HTMLElement | null>; className?: string; title: string; description: string; language: Language; children: ReactNode; footer?: ReactNode; wide?: boolean; finalFocus: RefObject<HTMLElement | null> }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return <DialogContent showCloseButton={false} finalFocus={finalFocus} initialFocus={initialFocus ?? titleRef} render={(props, state) => <div {...props} inert={state.nestedDialogOpen} />} className={cn('catalog-modal flex max-h-[calc(100dvh-40px)] w-[640px] max-w-[calc(100%-38px)] flex-col gap-0 overflow-hidden rounded-2xl border-white/[.94] bg-white/[.94] bg-[linear-gradient(140deg,#ffffff99,transparent_70%)] p-0 shadow-[0_14px_38px_#31353c1f,0_2px_6px_#31353c0a,inset_0_1px_0_#fff] backdrop-blur-[20px] backdrop-saturate-[108%] [@media(width<=540px)]:max-h-[calc(100dvh-24px)] [@media(width<=540px)]:w-[calc(100%-20px)] [@media(width<=540px)]:rounded-[14px] [@media(height<=420px)]:max-h-[calc(100dvh-12px)]', wide && 'w-[960px]', className)}>
    <DialogHeader className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-[14px] border-b border-border bg-white/[.36] px-6 py-5 [@media(width<=540px)]:gap-2 [@media(width<=540px)]:px-[18px] [@media(width<=540px)]:py-[17px] [@media(height<=420px)]:py-3">
      <div><DialogTitle ref={titleRef} tabIndex={-1} className="text-[22px] leading-[1.35] tracking-[-.025em] [@media(width<=540px)]:text-xl">{title}</DialogTitle><DialogDescription className="mt-[7px] text-[14px] [@media(width<=360px)]:text-[13px] [@media(height<=420px)]:hidden">{description}</DialogDescription></div>
      <DialogClose render={<Button variant="outline" size="icon" aria-label={language === 'en' ? 'Close dialog' : 'Tutup dialog'}/>}><Icon name="close"/></DialogClose>
      {feedback}
    </DialogHeader>
    <div className="catalog-modal-body min-h-0 overflow-y-auto overscroll-contain px-6 py-[22px] [scrollbar-width:none] [&::-webkit-scrollbar]:w-0 [@media(width<=540px)]:p-[18px]">{children}</div>
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-[10px] rounded-b-2xl border-t border-border bg-white/[.36] px-6 py-4 [@media(width<=540px)]:gap-2 [@media(width<=540px)]:px-[18px] [@media(width<=540px)]:py-[14px] [@media(width<=360px)]:p-3 [@media(width<=360px)]:[&>button]:flex-1 [@media(height<=420px)]:py-[10px]">{footer || <DialogClose render={<Button variant="outline"/>}>{language === 'en' ? 'Back' : 'Kembali'}</DialogClose>}</div>
  </DialogContent>;
}
const sectionClass = 'mt-[22px] [&>h3]:mb-[10px] [&>h3]:text-[17px] [&>h3]:leading-[1.25] [&>h3]:font-bold [&>h3]:tracking-[-.015em] [&>p]:text-[15px] [&>p]:text-muted-foreground';
const infoClass = 'flex items-start gap-[10px] rounded-[10px] border border-[#d8e0e4] bg-[#f0f4f6] px-4 py-[14px] text-[14px] text-[#435c6a] [&>.icon]:mt-[2px] [&>.icon]:shrink-0';
function QueryFeedback({ language, error, retry }: { language: Language; error: boolean; retry: () => void }) {
  return error ? <div role="alert"><p>{language === 'en' ? 'Could not load opportunities.' : 'Peluang tidak dapat dimuat.'}</p><Button variant="outline" onClick={retry}>{language === 'en' ? 'Try again' : 'Coba lagi'}</Button></div> : <p role="status">{language === 'en' ? 'Loading opportunities…' : 'Memuat peluang…'}</p>;
}
export function OpportunityDetail({ id, language, finalFocus, onCalendar }: { id: string; language: Language; finalFocus: RefObject<HTMLElement | null>; onCalendar?: () => void }) {
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const { motion } = RootRoute.useSearch();
  const query = useQuery(opportunityQuery(language, id));
  const p = query.isError ? undefined : query.data;
  const reasons = p ? preferenceReasons(p, goals.data?.profile ?? emptyProfile, language) : [];
  const t = (id: string, en: string) => language === 'en' ? en : id;
  return <CatalogModal language={language} finalFocus={finalFocus} title={p?.name || t('Memuat peluang…','Loading opportunities…')} description={p ? p.country + ' · ' + p.levels.map(level => degreeText({ levels: [level] }, language)).join(' / ') : ''} footer={<><DialogClose render={<Button variant="outline"/>}>{t('Kembali','Back')}</DialogClose>{p && <SavePlanButton opportunityId={id} name={p.name}>{t('Simpan & mulai rencana','Save & start a plan')}</SavePlanButton>}</>}>
    {!p ? <QueryFeedback language={language} error={query.isError} retry={() => void query.refetch()}/> : <>
      <div className="mb-5 flex flex-wrap items-center gap-[18px]"><Logo opportunity={p}/><div><Badge>{p.type === 'university' ? t('Kampus','University') : t('Beasiswa','Scholarship')}</Badge><p className="mt-[7px] text-[14px] text-muted-foreground">{p.provider} · {p.country}</p></div></div>
      <p className="mb-5 text-[16px] text-[#4b5d6a]">{p.summary}</p>
      {rankings(p).length > 0 && <div className="my-3 grid gap-2">{rankings(p).map(r => <Alert role={undefined} key={r.key} className={infoClass}><Icon name="school"/><p><a href={r.url} target="_blank" rel="noopener noreferrer" className="text-[#9a3717] underline underline-offset-[3px]">{r.label} {r.year}</a> · <strong>{r.rank}</strong></p></Alert>)}<p className="text-[13px] text-muted-foreground">{t('Peringkat bukan ukuran kelayakan atau peluang diterima.','Rankings do not determine eligibility or admission chances.')}</p></div>}
      <div className="my-5 grid grid-cols-2 gap-[18px] rounded-xl bg-[#f7f3ee] p-[18px] [&_small]:mb-[5px] [&_small]:block [&_small]:text-[13px] [&_small]:text-muted-foreground [&_strong]:text-[15px] [&_strong]:leading-[1.5] [@media(width<=540px)]:gap-4 [@media(width<=540px)]:p-4"><div><small>{t('Jenjang','Degree level')}</small><strong>{degreeText(p, language)}{p.studyType ? ' · ' + p.studyType : ''}</strong></div><div><small>{t('Jadwal pendaftaran','Application dates')}</small><strong>{t('Cek jadwal resmi','Check official dates')}</strong></div><div className="col-span-full"><small>{p.type === 'university' ? t('Biaya & dukungan studi','Fees & study support') : t('Cakupan pendanaan','Funding coverage')}</small><strong>{p.funding}</strong></div></div>
      {reasons.length > 0 && <Alert role={undefined} className={cn(infoClass, 'mt-[17px] border-[#d9cbbd] bg-[#f4eee7] text-[#5d5149]')}><Icon name="check"/><p>{reasons.join(' · ')}. {t('Ini kesesuaian preferensi, bukan konfirmasi kelayakan.', 'These match your preferences; they do not confirm eligibility.')}</p></Alert>}
      <section className={sectionClass}><h3>{p.type === 'university' ? t('Kenali sebelum memilih','What to know before choosing') : t('Hal penting untuk diperiksa','Important points to check')}</h3><ul className="list-disc pl-[22px] text-[15px] text-muted-foreground [&>li]:my-[9px]">{p.requirements.map(r => <li key={r}>{r}</li>)}</ul></section>
      <section className={sectionClass}><h3>{t('Mulai dari sumber yang tepat','Start with the right source')}</h3><a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={t('Situs resmi','Official website')} className="flex items-center justify-between gap-[15px] rounded-[10px] border border-[#b9a18c] bg-[#f7efe5] p-[15px] text-[15px] font-semibold text-[#594638] no-underline hover:border-[#977c65] hover:bg-[#eee1d2]"><span>{t('Buka ','Open ')}{p.type === 'university' ? t('informasi program resmi','official program information') : t('situs resmi program','official program website')}<small className="mt-[5px] block text-[13px] font-normal text-muted-foreground">{new URL(p.url).hostname} · {t('Dibuka di tab baru','Opens in a new tab')}</small></span><Icon name="external"/></a><p className="mt-[10px] text-[13px]!">{p.verifiedAt ? t('Ditinjau ','Reviewed ') + new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(p.verifiedAt + 'T12:00:00')) + '. ' : ''}{t('Periksa pengumuman terbaru dan tenggat untuk jalur yang kamu pilih.','Check the latest announcements and deadlines for your chosen route.')}</p></section>
      {p.catalog && <section className={sectionClass}>
        <h3>{t('Bukti dan penyedia','Evidence and Providers')}</h3>
        <VerificationSources value={p.catalog.verification} label="Opportunity" language={language}/>
        {p.catalog.providers.map(provider => <div key={provider.id} className="mt-4">
          <p className="font-semibold">{provider.name}</p>
          <a href={provider.website} target="_blank" rel="noopener noreferrer" aria-label={t('Situs penyedia','Provider website')} className="text-primary underline underline-offset-4">{t('Situs penyedia','Provider website')}</a>
          <VerificationSources value={provider.verification} label={provider.name} language={language}/>
        </div>)}
      </section>}
      {p.type === 'scholarship' && <section className={sectionClass}><h3>{t('Lihat jadwal beasiswa','View scholarship dates')}</h3><p>{t('Jadwal resmi yang terkonfirmasi, referensi 2026, dan target pribadimu tersedia di kalender.','Confirmed official dates, 2026 references, and your personal targets are available in the calendar.')}</p><Link to="/calendar" search={{ lang: language, motion, opportunity: id }} onClick={onCalendar} className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-[9px] border border-[#baaa9e] bg-[#fffdfa] px-4 py-[10px] text-[14px] font-semibold text-[#5d5149] no-underline shadow-control hover:bg-[#f4eee7]"><Icon name="calendar"/>{t('Buka kalender beasiswa','Open scholarship calendar')}</Link></section>}
      {p.note && <Alert role={undefined} className={cn(infoClass, 'mt-[18px] border-[#edd1b0] bg-[#fff3e4] text-[#795235]')}><Icon name="info"/><p>{p.note}</p></Alert>}
    </>}
  </CatalogModal>;
}
function VerificationSources({ value, label, language }: { value: NonNullable<PublicOpportunity['catalog']>['verification']; label: string; language: Language }) {
  const status = language === 'en' ? { confirmed: 'Confirmed', unconfirmed: 'Unconfirmed — check the sources before acting.', conflicting: 'Conflicting sources — check before acting.' } : { confirmed: 'Terkonfirmasi', unconfirmed: 'Belum terkonfirmasi — periksa sumber.', conflicting: 'Sumber bertentangan — periksa sebelum bertindak.' };
  return <div className="mt-2 text-sm text-muted-foreground">
    <p>{label}: {status[value.status]}</p>
    {value.lastCheckedAt && <p>{language === 'en' ? 'Last checked' : 'Terakhir diperiksa'}: {value.lastCheckedAt}</p>}
    {value.lastVerifiedAt && <p>{language === 'en' ? 'Last verified' : 'Terakhir diverifikasi'}: {value.lastVerifiedAt}</p>}
    <ul className="mt-2 flex flex-col gap-2">{value.sourceUrls.map((url, index) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${label} source ${index + 1}`} className="text-primary underline underline-offset-4">{new URL(url).hostname} · {index + 1}</a></li>)}</ul>
  </div>;
}
export function ComparisonDetail({ ids, language, finalFocus }: { ids: string[]; language: Language; finalFocus: RefObject<HTMLElement | null> }) {
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const query = useQuery(comparisonQuery(language, ids));
  const t = (id: string, en: string) => language === 'en' ? en : id;
  const list = query.isError ? undefined : query.data;
  const rows: [string, (p: PublicOpportunity) => string][] = [
    [t('Peringkat QS','QS rank'), p => p.qsRank ? `${p.qsYear} · ${p.qsRank}` : t('Tidak tercantum','Not listed')],
    ...(list?.some(p => p.theRank) ? [[t('Peringkat THE','THE rank'), (p: PublicOpportunity) => p.theRank ? `${p.theYear} · ${p.theRank}` : t('Tidak tercantum','Not listed')] as [string, (p: PublicOpportunity) => string]] : []),
    [t('Jenis','Type'), p => p.type === 'university' ? t('Kampus · informasi penerimaan','University · admissions information') : t('Beasiswa · program pendanaan','Scholarship · funding program')],
    [t('Negara','Destination'), p => p.country], [t('Jenjang','Degree level'), p => degreeText(p, language) + (p.studyType ? ' · ' + p.studyType : '')],
    [t('Pendanaan','Funding'), p => p.funding], [t('Yang perlu dicek','What to check'), p => p.requirements[0]!],
    [t('Jadwal','Schedule'), () => t('Mengikuti jalur dan program resmi','Depends on the official program and application route')],
    [t('Preferensi kamu','Your preferences'), p => preferenceReasons(p, goals.data?.profile ?? emptyProfile, language).join(' · ') || t('Belum ada preferensi yang cocok','No matching preferences yet')],
  ];
  return <CatalogModal wide language={language} finalFocus={finalFocus} title={t('Pilihan yang lebih matang.','More informed choices.')} description={t(`Bandingkan ${ids.length} peluang, lalu simpan pilihanmu untuk diperiksa lebih lanjut.`,`Compare ${ids.length} opportunities, then save your choices for a closer look.`)} footer={<><DialogClose render={<Button variant="outline"/>}>{t('Tinjau lagi','Review again')}</DialogClose>{list && <ComparisonSave ids={ids}/>}</>}>
    {!list ? <QueryFeedback language={language} error={query.isError} retry={() => void query.refetch()}/> : <>
      <p className="mb-[10px] hidden text-[13px] text-muted-foreground [@media(width<=760px)]:block">{t('Geser tabel ke samping untuk melihat setiap pilihan.','Swipe the table sideways to see each choice.')}</p>
      <div role="region" aria-label={t('Tabel perbandingan, geser ke samping untuk melihat semua pilihan','Comparison table, scroll horizontally to see every choice')} tabIndex={0} className="overflow-x-auto rounded-xl border border-border"><table className="w-full min-w-[560px] border-collapse text-[14px] [&_th]:bg-muted [&_th]:font-bold [&_th]:first:w-[140px] [&_th]:first:min-w-[110px] [&_td]:min-w-[175px] [&_td]:bg-white [&_th:not(:first-child)]:min-w-[175px] [&_th]:border-r [&_th]:border-b [&_th]:border-border [&_th]:p-[14px] [&_th]:text-left [&_th]:align-top [&_td]:border-r [&_td]:border-b [&_td]:border-border [&_td]:p-[14px] [&_td]:align-top"><caption className="sr-only">{t('Perbandingan peluang pilihanmu','Comparison of your selected opportunities')}</caption><thead><tr><th scope="col">{t('Aspek','Aspect')}</th>{list.map(p => <th scope="col" key={p.id}><div className="mb-[10px]"><Logo opportunity={p}/></div><h3 className="leading-[1.25] font-bold tracking-[-.015em]">{p.name}</h3></th>)}</tr></thead><tbody>{rows.map(([label, read]) => <tr key={label}><th scope="row">{label}</th>{list.map(p => <td key={p.id}>{read(p)}</td>)}</tr>)}<tr><th scope="row">{t('Sumber','Source')}</th>{list.map(p => <td key={p.id}><a className="text-[#9a3717] underline underline-offset-[3px]" href={p.url} target="_blank" rel="noopener noreferrer">{t('Situs resmi','Official website')}<span className="sr-only"> {p.name} {t('(tab baru)','(new tab)')}</span></a></td>)}</tr></tbody></table></div>
      <Alert role={undefined} className={infoClass}><Icon name="compass"/><p>{t('Beasiswa dan penerimaan kampus bisa punya aplikasi terpisah. Pertimbangkan jenjang, cakupan biaya, dan persyaratan sebelum menyusun rencana.','Scholarship and university admission applications may be separate. Consider the degree level, funding coverage, and requirements when making your plan.')}</p></Alert>
    </>}
  </CatalogModal>;
}
