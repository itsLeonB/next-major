import { useRef, type ReactElement, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogTrigger } from './ui/dialog';
import { buttonVariants } from './ui/button';
import { Icon } from './icon';
import { CatalogModal } from '../features/catalog/catalog-dialogs';
import { useStudent } from '../features/auth/auth-provider';
import { goalsQuery } from '../features/goals/goals.queries';
import { plansQuery } from '../features/plans/plans.queries';
import { emptyProfile, nextStep } from '../features/goals/goals';
import { NextStepLink } from '../features/goals/next-step-link';
import { localDay } from '../features/plans/lifecycle';
import { Route } from '../routes/__root';

export function Guide({ trigger }: { trigger: ReactElement<{ children?: ReactNode }> }) {
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const plans = useQuery({ ...plansQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const focus = useRef<HTMLButtonElement>(null);
  const next = nextStep(goals.data?.profile ?? emptyProfile, plans.data ?? [], localDay(Intl.DateTimeFormat().resolvedOptions().timeZone));
  const steps = [
    [t('Tentukan tujuan', 'Set your goals'), [t('Pilih jenjang dan bidang di Akun saya.', 'Choose a degree and field in My account.')]],
    [t('Pilih peluang', 'Choose your options'), [t('Saring peluang, bandingkan 2–3 pilihan, lalu simpan ke Rencanaku.', 'Filter opportunities, compare 2–3 options, then save them to Plans.')]],
    [t('Siapkan aplikasi', 'Prepare your application'), [t('Ikuti checklist, tambah tugas, dan atur target di rencanamu.', 'Follow the checklist, add tasks, and set a target in your plan.'), t('Lihat tanggalmu atau tambahkan acara pribadi di Kalender.', 'See your dates or add personal events in Calendar.')]],
    [t('Catat pengiriman', 'Record your submission'), [t('Daftar melalui portal resmi, lalu catat pengirimannya di rencanamu.', 'Apply through the official portal, then record the submission in your plan.')]],
  ] as const;
  return <Dialog><DialogTrigger ref={focus} render={trigger}>{trigger.props.children}</DialogTrigger><CatalogModal language={lang} finalFocus={focus} title={t('Panduan singkat', 'Quick guide')} description={t('Empat langkah, satu per satu.', 'Four steps, one at a time.')} footer={<NextStepLink next={next} close className={buttonVariants()}>{t('Lanjutkan perjalanan', 'Continue journey')}</NextStepLink>}>
    <ol className="m-0 list-decimal pl-[1.7em] [&>li]:mb-[14px] [&>li]:border-b [&>li]:border-border [&>li]:pb-[14px] [&>li]:pl-[5px] [&>li:last-child]:mb-0 [&>li:last-child]:border-0 [&>li:last-child]:pb-0 [&>li::marker]:text-[18px] [&>li::marker]:font-[750] [&>li::marker]:text-[#9a3717]">{steps.map(([title, points]) => <li key={title}><h3 className="mb-[5px] text-[16px] leading-[1.4] font-bold">{title}</h3><ul className="m-0 list-disc pl-[18px] text-[15px] leading-[1.55] text-muted-foreground [&>li+li]:mt-1">{points.map(point => <li key={point}>{point}</li>)}</ul></li>)}</ol>
    <p className="mt-[18px] flex items-start gap-2 rounded-[10px] bg-[#f4eee7] p-3 text-[13px] text-muted-foreground [&>.icon]:mt-[2px] [&>.icon]:size-[18px] [&>.icon]:shrink-0"><Icon name="folder"/>{t('Rencana akunmu tersimpan di server. Masuk untuk memuatnya; koneksi internet diperlukan.', 'Your account plans are saved on the server. Sign in to load them; an internet connection is required.')}</p>
  </CatalogModal></Dialog>;
}
