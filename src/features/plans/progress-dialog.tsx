import { useRef, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogTrigger, DialogClose } from '../../components/ui/dialog';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { Route } from '../../routes/__root';
import { progressQuery } from './plans.queries';
import { goalsQuery } from '../goals/goals.queries';
import { profileComplete } from '../goals/goals';

export function ProgressDialog({ sessionId, trigger, footer }: { sessionId: string; trigger?: string; footer?: ReactNode }) {
  const { lang } = Route.useSearch();
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const query = useQuery(progressQuery(sessionId));
  const goals = useQuery(goalsQuery(sessionId));
  const focus = useRef<HTMLButtonElement>(null);
  const progress = query.data;
  return <Dialog>
    <DialogTrigger render={<Button ref={focus} variant={trigger ? 'ghost' : 'outline'}/>}>{trigger ?? <><Icon name="passport"/>{t('Paspor perjalananmu', 'Your journey passport')}{progress && ` · ${progress.xp} XP`}</>}</DialogTrigger>
    <CatalogModal language={lang} finalFocus={focus} title={t('Paspor perjalananmu.', 'Your journey passport.')} description={t('Bukti kecil bahwa kamu terus bergerak.', 'Small reminders that you’re moving forward.')} footer={<>{footer}<DialogClose render={<Button/>}>{t('Lanjutkan langkahku', 'Continue my journey')}</DialogClose></>}>
      {!progress || !goals.data ? query.isError || goals.isError ? <div role="alert"><p>{t('Progres tidak dapat dimuat.', 'Could not load progress.')}</p><Button variant="outline" onClick={() => { void query.refetch(); void goals.refetch(); }}>{t('Coba lagi', 'Try again')}</Button></div> : <p role="status">{t('Memuat progres…', 'Loading progress…')}</p> : <>
        <section className="rounded-xl border border-[#d9cbbd] bg-[#f4eee7] px-5 py-6 text-center">
          <img src={`/assets/discovery/majo-${progress.level > 2 ? 'celebrate' : 'plan'}.svg`} alt="Majo" width="100" height="92" className="mx-auto mb-2 w-[100px]"/>
          <h3 className="text-xl font-bold">{progress.current[lang]}</h3>
          <p className="mt-[5px] text-[14px] text-muted-foreground">{t(`Level ${progress.level + 1} · ${progress.xp} XP dari langkah nyata`, `Level ${progress.level + 1} · ${progress.xp} XP from real progress`)}</p>
          <div role="progressbar" aria-label={t('Progres level', 'Level progress')} aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} className="mx-auto my-3 h-[7px] max-w-[340px] overflow-hidden rounded-[4px] bg-[#e7ddd2]"><span className="motion-element block h-full rounded-[4px] bg-[#bd461b] transition-[width] duration-220 ease-nextmajor" style={{ width: `${progress.percent}%` }}/></div>
          <p className="text-[14px] text-muted-foreground">{progress.next ? t(`${progress.next.xp - progress.xp} XP menuju ${progress.next.id}`, `${progress.next.xp - progress.xp} XP to ${progress.next.en}`) : t('Level tertinggi tercapai. Tetap lanjutkan persiapanmu.', 'Highest level reached. Keep preparing your next step.')}</p>
        </section>
        <div className="mt-4 grid grid-cols-2 gap-3 [@media(width<=540px)]:grid-cols-1">{[
          { icon: 'compass' as const, title: t('Arah yang ditentukan', 'A direction to follow'), copy: t('Tujuan studi sudah ditentukan.', 'Your study goals are set.'), earned: goals.data ? profileComplete(goals.data.profile) : false },
          { icon: 'book' as const, title: t('Pilihan yang dipahami', 'An informed choice'), copy: t('Syarat resmi telah kamu pelajari.', 'You have reviewed the official requirements.'), earned: progress.requirementsReviewed },
          { icon: 'document' as const, title: t('Persiapan yang matang', 'Thoughtful preparation'), copy: t('Lima langkah persiapan ditinjau.', 'Five preparation steps reviewed.'), earned: progress.preparationReady },
          { icon: 'flag' as const, title: t('Langkah yang berani', 'A brave step'), copy: t('Pengiriman aplikasi sudah tercatat.', 'Your application submission is recorded.'), earned: progress.submissionRecorded },
        ].map(badge => <article key={badge.icon} className={cn('rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground', badge.earned && 'border-solid border-[#d9cbbd] bg-[#f4eee7] text-[#5d5149]')}><span className="inline-block"><Icon name={badge.icon}/></span><h3 className="mt-2 font-bold">{badge.title}</h3><p className="mt-1 text-[13px]">{badge.earned && t('Tercapai · ', 'Achieved · ')}{badge.copy}</p></article>)}</div>
        <section className="mt-[22px]"><h3 className="mb-[10px] text-[17px] font-bold">{t('Progres yang punya manfaat', 'Progress with purpose')}</h3>
          <dl className="flex flex-col">{[[t('Tentukan tujuan studi', 'Set study goals'), '30 XP'], [t('Bandingkan dan simpan pilihan', 'Compare and save choices'), '20 XP'], [t('Pelajari syarat resmi', 'Review official requirements'), t('25 XP / peluang', '25 XP / opportunity')], [t('Selesaikan persiapan dokumen', 'Complete document preparation'), t('10 XP / tugas', '10 XP / task')], [t('Tentukan target pribadi', 'Set a personal target'), t('15 XP / peluang', '15 XP / opportunity')], [t('Catat pengiriman aplikasi', 'Record an application submission'), t('50 XP / peluang', '50 XP / opportunity')]].map(([label, points]) => <div key={label} className="flex justify-between gap-4 border-b border-border py-3 text-[14px]"><dt>{label}</dt><dd className="shrink-0 font-bold">{points}</dd></div>)}</dl>
          <p className="mt-[13px] text-[13px] text-muted-foreground">{t('XP diperoleh sekali untuk setiap pencapaian. Mengulang klik atau menghapus tanda centang tidak menambah XP. XP menyimpan pencapaian yang pernah diraih.', 'XP is awarded once for each achievement. Repeated clicks or unchecking a task do not add XP. XP records past achievements.')}</p>
        </section>
        <p className="mt-5 rounded-[10px] border border-[#d9cbbd] bg-[#f4eee7] px-4 py-[14px] text-[14px]">{t('Tidak ada streak yang harus dijaga. Semua panduan dan alat tetap terbuka. XP merayakan persiapan, bukan mengukur peluang lolos.', 'There’s no streak to maintain. Every guide and tool remains available. XP celebrates preparation; it does not measure your chance of selection.')}</p>
      </>}
    </CatalogModal>
  </Dialog>;
}
