import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useRouter, useNavigate, useLocation } from '@tanstack/react-router';
import { useStudent } from '../auth/auth-provider';
import { LoginDialog } from '../auth/login-dialog';
import { Button, buttonVariants } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/card';
import { Dialog, DialogClose } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { degreeText } from '../catalog/catalog-display';
import { Route } from '../../routes/__root';
import { plansQuery, planQuery } from './plans.queries';
import { PlanPreparation, PreparationBar, type Plan } from './plan-preparation';
import { CHECK_TEXT } from './preparation-copy';
import { ProgressDialog } from './progress-dialog';
import { RewardFeedback } from './reward-feedback';
import { PrivateOpportunityDialog } from '../private-opportunities/private-opportunity-dialog';

export function PlansError() {
  const { lang } = Route.useSearch();
  const router = useRouter();
  return <section role="alert" className="flex flex-col items-start gap-4"><h1 className="text-2xl font-bold">{lang === 'en' ? 'Could not load plans.' : 'Rencana tidak dapat dimuat.'}</h1><p>{lang === 'en' ? 'Check your connection and try again.' : 'Periksa koneksi lalu coba lagi.'}</p><Button variant="outline" onClick={() => void router.invalidate()}>{lang === 'en' ? 'Try again' : 'Coba lagi'}</Button></section>;
}
export function PlansPage({ selectedPlanId }: { selectedPlanId?: string }) {
  const { lang } = Route.useSearch();
  const { sessionId, ready } = useStudent();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  return <section className="flex flex-col gap-5"><header><h1 className="text-3xl font-bold">{t('Rencanaku', 'My plans')}</h1><p className="mt-[7px] text-muted-foreground">{t('Simpan pilihanmu, lalu siapkan satu langkah berikutnya.', 'Keep your choices together, then prepare your next step.')}</p></header>{!ready ? <p role="status">{t('Memuat akun…', 'Loading account…')}</p> : sessionId ? <SavedPlans key={sessionId} sessionId={sessionId} selectedPlanId={selectedPlanId}/> : <><p>{t('Masuk untuk melihat rencana tersimpan.', 'Sign in to see your saved plans.')}</p><LoginDialog trigger={<Button className="self-start" />}>{t('Masuk', 'Sign in')}</LoginDialog></>}</section>;
}
function SavedPlans({ sessionId, selectedPlanId }: { sessionId: string; selectedPlanId?: string }) {
  const search = Route.useSearch();
  const { lang } = search;
  const navigate = useNavigate();
  const savedFeedback = useLocation({ select: location => location.state.planSave });
  const privateSaved = useLocation({ select: location => location.state.privateOpportunitySaved });
  const [feedback, setFeedback] = useState(savedFeedback?.sessionId === sessionId ? savedFeedback : undefined);
  useEffect(() => {
    if (savedFeedback) {
      setFeedback(savedFeedback.sessionId === sessionId ? savedFeedback : undefined);
      void navigate({ to: '.', search, replace: true, resetScroll: false, state: previous => ({ ...previous, planSave: undefined }) });
    }
  }, [savedFeedback, sessionId, navigate, search]);
  const query = useQuery(plansQuery(sessionId));
  const [openId, setOpenId] = useState(selectedPlanId ?? null);
  useEffect(() => { setOpenId(selectedPlanId ?? null); }, [selectedPlanId]);
  const focusReturn = useRef<HTMLElement>(null);
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  if (query.isPending) return <div role="status">{t('Memuat rencana…', 'Loading plans…')}<Skeleton className="h-48" /></div>;
  if (query.isError && !query.data) return <div role="alert"><p>{t('Rencana tidak dapat dimuat. Periksa koneksi lalu coba lagi.', 'Could not load plans. Check your connection and try again.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{t('Coba lagi', 'Try again')}</Button></div>;
  return <>
    {privateSaved === sessionId && <p role="status">{t('Peluang pribadimu tersimpan.', 'Your personal opportunity is saved.')}</p>}
    {feedback && <RewardFeedback message={t(`${feedback.count} pilihan masuk ke rencanamu`, `${feedback.count} choices added to your plans`)} gained={feedback.gained}/>}
    <div className="flex flex-wrap items-center gap-3 self-start"><ProgressDialog sessionId={sessionId}/><PrivateOpportunityDialog/></div>
    {query.isError && <p role="alert">{t('Pembaruan belum dapat dimuat. Data terakhir tetap ditampilkan.', 'Could not refresh. Showing the last confirmed data.')}</p>}
    {!query.data!.length ? <><p>{t('Belum ada rencana tersimpan.', 'No saved plans yet.')}</p><div className="flex flex-col items-center rounded-[14px] border border-dashed border-[#d2c3b6] bg-[#fcfaf7] px-6 py-8 text-center"><img src="/assets/discovery/majo-plan.svg" alt="Majo" width="100" height="92" className="mb-3"/><h2 className="mb-[10px] text-[22px] font-bold">{t('Simpan satu peluang. Mulai satu rencana.', 'Save an opportunity. Start a plan.')}</h2><p className="mb-[18px] max-w-[500px] text-muted-foreground">{t('Temukan beasiswa atau kampus, lalu simpan. Majo akan membantumu menyiapkan langkah berikutnya.', 'Find a scholarship or university, then save it. Majo will help you prepare your next step.')}</p><Link to="/explore" search={search} className="underline">{t('Jelajahi peluang', 'Explore opportunities')}</Link></div></> : <div className="grid grid-cols-2 gap-4 [@media(width<=760px)]:grid-cols-1">{query.data!.map(plan => <PlanCard key={plan.id} plan={plan}/>)}</div>}
    <p className="flex items-start gap-2 text-[13px] text-muted-foreground"><Icon name="info"/>{t('Rencana ini membantu persiapanmu. Berkas dan formulir pendaftaran tetap dikirim melalui portal resmi penyelenggara.', 'This plan helps with your preparation. Application documents and forms must still be submitted through the provider’s official portal.')}</p>
    <Dialog open={openId !== null} onOpenChange={isOpen => {
      if (!isOpen) setOpenId(null);
      if (!isOpen && selectedPlanId) void navigate({ to: '/plans', search }).then(() => {
        const link = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]')).find(link => new URL(link.href).pathname === '/plans/' + selectedPlanId);
        if (document.activeElement === document.body || document.activeElement?.id === 'main') link?.focus({ preventScroll: true });
      });
    }}>{openId && <PlanRecord key={openId} sessionId={sessionId} planId={openId} finalFocus={focusReturn}/>}</Dialog>
  </>;
}
function PlanCard({ plan }: { plan: Plan }) {
  const search = Route.useSearch();
  const { lang } = search;
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const next = plan.state === 'submitted' ? t('Pantau email dan portal resmi untuk kabar berikutnya.', 'Check your email and the official portal for updates.') : plan.progress.next ? CHECK_TEXT[plan.progress.next][lang][0] : t('Tentukan target pribadi untuk aplikasimu.', 'Set a personal target for your application.');
  return <Card role="article" className="min-w-0 p-[22px]">
    <CardHeader><div className="mb-4 flex min-w-0 items-center justify-between gap-3">{plan.isPrivate ? <div className="flex h-11 w-[82px] shrink-0 items-center rounded-lg bg-white p-[7px]"><span aria-label={plan.source.name} className="grid h-11 w-[68px] place-items-center rounded-lg border border-[#dce3e9] bg-[#edf2f4] font-bold text-[#35516a]">{plan.source.name.split(/\s+/).filter(word => !['the','of','and'].includes(word.toLowerCase())).map(word => word[0]).slice(0,3).join('').toUpperCase()}</span></div> : <img src={plan.logoPath} alt="" width="82" height="44" className="h-11 w-[82px] object-contain"/>}<Badge className={cn('max-w-[65%] text-right whitespace-normal text-[#5d5149] [overflow-wrap:anywhere]', plan.archived ? 'bg-[#f2eeea]' : plan.state !== 'submitted' && plan.progress.completed > 0 && 'bg-[#fff0e5] text-[#9b3515]')}>{plan.archived ? t('Diarsipkan', 'Archived') : plan.state === 'submitted' ? t('Pengiriman tercatat', 'Submission recorded') : plan.progress.completed ? t('Dalam persiapan', 'In preparation') : t('Pilihan tersimpan', 'Saved choices')}</Badge></div>
      <CardTitle className="mb-[6px] px-0 [overflow-wrap:anywhere]"><Link to="/plans/$planId" params={{ planId: plan.id }} search={search}>{plan.source.name}</Link></CardTitle>
      {plan.isPrivate && <Badge className="mb-[10px] self-start bg-[#edf1e7] text-[#4c633d]">{t('Ditambahkan olehmu', 'Added by you')}</Badge>}
      <CardDescription className="mt-0 mb-[18px] px-0 text-[14px] text-[#665e58] [overflow-wrap:anywhere]">{plan.country[lang]} · {plan.source.type === 'university' ? t('Kampus', 'University') : t('Beasiswa', 'Scholarship')} · {degreeText(plan.source, lang)}</CardDescription>
    </CardHeader>
    <CardContent className="px-0"><div className="mb-2 flex flex-wrap justify-between gap-2 text-[14px]"><span>{t('Persiapan', 'Preparation')}</span><strong>{plan.progress.completed}/5 {t('selesai', 'complete')}</strong></div><PreparationBar completed={plan.progress.completed} label={t('Persiapan ', 'Preparation for ') + plan.source.name}/></CardContent>
    <div className="flex flex-1 items-start gap-2 pt-3 pb-4 text-[14px] text-[#665e58] [overflow-wrap:anywhere]"><span className="mt-[2px] text-[#5d5149] [&_.icon]:size-[18px]"><Icon name={plan.state === 'submitted' ? 'mail' : 'sprout'}/></span><span>{next}</span></div>
    <CardFooter className="gap-3 border-[#e4dcd3] bg-transparent px-0 pt-4 pb-0"><span className="flex max-w-full flex-[1_1_140px] items-start gap-[6px] text-[14px] text-[#665e58] [&_.icon]:mt-[2px] [&_.icon]:size-[17px]"><Icon name="calendar"/>{plan.targetDate ? t('Target: ', 'Target: ') + new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(plan.targetDate + 'T12:00:00')) : t('Target pribadi belum diatur', 'Personal target not set')}</span><Link to="/plans/$planId" params={{ planId: plan.id }} search={search} aria-label={t('Buka rencana', 'Open plan')} className={buttonVariants()}>{t('Lanjutkan', 'Continue')}</Link></CardFooter>
  </Card>;
}
export function PlanPage({ planId }: { planId: string }) { return <PlansPage selectedPlanId={planId}/>; }
function PlanRecord({ sessionId, planId, finalFocus }: { sessionId: string; planId: string; finalFocus: React.RefObject<HTMLElement | null> }) {
  const query = useQuery(planQuery(sessionId, planId));
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const plan = query.data;
  return <CatalogModal wide language={lang} finalFocus={finalFocus} title={plan?.source.name ?? t('Memuat rencana…', 'Loading plan…')} description={plan ? `${plan.country[lang]} · ${t('Perubahan tersimpan setelah konfirmasi server.', 'Changes are saved after server confirmation.')}` : ''} footer={<DialogClose render={<Button variant="outline"/>}>{t('Selesai untuk sekarang', 'Done for now')}</DialogClose>}>
    {!plan ? query.isError ? <div role="alert"><p>{t('Rencana tidak tersedia. Masuk ke akun yang sesuai lalu coba lagi.', 'Plan unavailable. Sign in to the correct account and try again.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{t('Coba lagi', 'Try again')}</Button></div> : <p role="status">{t('Memuat rencana…', 'Loading plan…')}</p> : <>{query.isError && <p role="alert">{t('Pembaruan belum dapat dimuat. Drafmu tetap di sini.', 'Could not refresh. Your draft is still here.')}</p>}{plan.isPrivate && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-[#f4eee7] px-[15px] py-3 text-[14px] text-[#5d5149]"><span>{t('Ditambahkan olehmu', 'Added by you')}</span><PrivateOpportunityDialog plan={plan} textTrigger/></div>}<PlanPreparation plan={plan}/></>}
  </CatalogModal>;
}
