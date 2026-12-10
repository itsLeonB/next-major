import { useQuery } from '@tanstack/react-query';
import { Link, useRouter } from '@tanstack/react-router';
import { useStudent } from '../auth/auth-provider';
import { LoginDialog } from '../auth/login-dialog';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Skeleton } from '../../components/ui/skeleton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/card';
import { Route } from '../../routes/__root';
import { plansQuery, planQuery } from './plans.queries';

export function PlansError() {
  const { lang } = Route.useSearch();
  const router = useRouter();
  return <section role="alert" className="flex flex-col items-start gap-4"><h1 className="text-2xl font-bold">{lang === 'en' ? 'Could not load plans.' : 'Rencana tidak dapat dimuat.'}</h1><p>{lang === 'en' ? 'Check your connection and try again.' : 'Periksa koneksi lalu coba lagi.'}</p><Button variant="outline" onClick={() => void router.invalidate()}>{lang === 'en' ? 'Try again' : 'Coba lagi'}</Button></section>;
}
export function PlansPage() {
  const { lang } = Route.useSearch();
  const { sessionId, ready } = useStudent();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  return <section className="flex flex-col gap-5"><header><h1 className="text-3xl font-bold">{t('Rencanaku', 'My plans')}</h1><p className="mt-[7px] text-muted-foreground">{t('Simpan pilihanmu, lalu siapkan satu langkah berikutnya.', 'Keep your choices together, then prepare your next step.')}</p></header>{!ready ? <p role="status">{t('Memuat akun…', 'Loading account…')}</p> : sessionId ? <SavedPlans sessionId={sessionId} /> : <><p>{t('Masuk untuk melihat rencana tersimpan.', 'Sign in to see your saved plans.')}</p><LoginDialog trigger={<Button className="self-start" />}>{t('Masuk', 'Sign in')}</LoginDialog></>}</section>;
}
function SavedPlans({ sessionId }: { sessionId: string }) {
  const search = Route.useSearch();
  const { lang } = search;
  const query = useQuery(plansQuery(sessionId));
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  if (query.isPending) return <div role="status">{t('Memuat rencana…', 'Loading plans…')}<Skeleton className="h-48" /></div>;
  if (query.isError) return <div role="alert"><p>{t('Rencana tidak dapat dimuat. Periksa koneksi lalu coba lagi.', 'Could not load plans. Check your connection and try again.')}</p><Button variant="outline" onClick={() => void query.refetch()}>{t('Coba lagi', 'Try again')}</Button></div>;
  if (!query.data.length) return <><p>{t('Belum ada rencana tersimpan.', 'No saved plans yet.')}</p><Link to="/explore" search={search} className="underline">{t('Jelajahi peluang', 'Explore opportunities')}</Link></>;
  return <div className="grid grid-cols-3 gap-4 max-[1100px]:grid-cols-2 max-[760px]:grid-cols-1">{query.data.map(plan => {
    const text = lang === 'en' ? plan.source.en : plan.source;
    return <Card key={plan.id} role="article"><CardHeader><div className="flex items-center justify-between px-5 pt-5"><img src={plan.logoPath} alt="" width="116" height="48" className="h-12 w-[116px] rounded-lg bg-white object-contain p-[7px]" /></div><CardTitle><Link to="/plans/$planId" params={{ planId: plan.id }} search={search}>{plan.source.name}</Link></CardTitle><CardDescription>{text.provider}</CardDescription></CardHeader><CardContent><Badge>{plan.archived ? t('Arsip', 'Archived') : plan.state === 'submitted' ? t('Terkirim', 'Submitted') : plan.state === 'preparing' ? t('Persiapan', 'Preparing') : t('Tersimpan', 'Saved')}</Badge><p className="mt-3 text-muted-foreground">{text.summary}</p></CardContent><CardFooter><Link to="/plans/$planId" params={{ planId: plan.id }} search={search} className="underline">{t('Buka rencana', 'Open plan')}</Link></CardFooter></Card>;
  })}</div>;
}
export function PlanPage({ planId }: { planId: string }) {
  const { sessionId } = useStudent();
  const { lang } = Route.useSearch();
  if (!sessionId) return <PlansPage />;
  return <PlanRecord sessionId={sessionId} planId={planId} lang={lang} />;
}
function PlanRecord({ sessionId, planId, lang }: { sessionId: string; planId: string; lang: string }) {
  const query = useQuery(planQuery(sessionId, planId));
  if (query.isPending) return <p role="status">{lang === 'en' ? 'Loading plan…' : 'Memuat rencana…'}</p>;
  if (query.isError) return <p role="alert">{lang === 'en' ? 'Plan unavailable. Sign in to the correct account and try again.' : 'Rencana tidak tersedia. Masuk ke akun yang sesuai lalu coba lagi.'}</p>;
  const text = lang === 'en' ? query.data.source.en : query.data.source;
  return <section className="flex flex-col gap-4"><h1 className="text-3xl font-bold">{query.data.source.name}</h1><p>{text.provider}</p><p>{text.summary}</p><p role="status">{lang === 'en' ? 'Saved to your account.' : 'Tersimpan di akunmu.'}</p></section>;
}
