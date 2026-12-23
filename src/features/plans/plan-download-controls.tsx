import { useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogClose, DialogTrigger } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { Route } from '../../routes/__root';
import { CatalogModal } from '../catalog/catalog-dialogs';
import { PrivateDownload } from '../downloads/private-download';
import { downloadFile } from '../../lib/download';
import { getPlan } from './plans.functions';
import { getTasks } from '../tasks/tasks.functions';
import { planSummary, essayTemplate } from './plan-download';
import { DownloadFeedback } from '../downloads/download-feedback';

export function PlanDownload({ planId, onFeedback }: { planId: string; onFeedback: (message: string) => void }) {
  const { lang } = Route.useSearch(), en = lang === 'en';
  return <PrivateDownload onFeedback={onFeedback} variant="outline" className="mt-4 w-full px-[13px]" success={en ? 'Plan summary ready to download.' : 'Ringkasan rencana disiapkan untuk diunduh.'} read={async initiatingSessionId => {
    const [plan,tasks] = await Promise.all([getPlan({ data: { initiatingSessionId,planId } }),getTasks({ data: { initiatingSessionId } })]);
    return { filename: `${en ? 'NextMajor_Plan' : 'NextMajor_Rencana'}_${plan.opportunityId}.txt`,content: planSummary(plan,tasks,lang) };
  }}><Icon name="download"/>{en ? 'Download plan summary' : 'Unduh ringkasan rencana'}</PrivateDownload>;
}
export function EssayOutline({ textLink = false }: { textLink?: boolean }) {
  const { lang } = Route.useSearch(), en = lang === 'en';
  const focus = useRef<HTMLButtonElement>(null);
  const [status,setStatus] = useState<{ message: string; sequence: number } | null>(null);
  return <Dialog onOpenChange={() => setStatus(null)}><DialogTrigger render={<Button ref={focus} variant={textLink ? 'link' : 'outline'} className={textLink ? 'mt-[15px] px-0' : 'rounded-[10px] px-4 py-[10px] [@media(width<=540px)]:ml-10'}/>}>{textLink ? <><Icon name="book"/>{en ? 'Need help with your essay?' : 'Butuh bantuan menulis esai?'}</> : en ? 'Open essay outline' : 'Buka kerangka esai'}</DialogTrigger><CatalogModal feedback={status && <DownloadFeedback key={status.sequence} message={status.message} inDialog/>} language={lang} finalFocus={focus} title={en ? 'Start with a real story.' : 'Mulai dari cerita yang nyata.'} description={en ? 'This outline helps organize your ideas; it is not a ready-to-submit answer.' : 'Kerangka ini membantu menyusun ide, bukan jawaban siap kirim.'} footer={<><DialogClose render={<Button variant="outline" className="[@media(width>540px)]:px-4"/>}>{en ? 'Back' : 'Kembali'}</DialogClose><Button onClick={() => { downloadFile({ filename: en ? 'NextMajor_Essay_Outline.txt' : 'NextMajor_Kerangka_Esai.txt',content: essayTemplate[lang] }); setStatus(previous => ({ message: en ? 'Essay outline ready to download.' : 'Kerangka esai disiapkan untuk diunduh.',sequence: (previous?.sequence ?? 0) + 1 })); }}><Icon name="download"/>{en ? 'Download outline' : 'Unduh kerangka'}</Button></>}><div className="rounded-xl border border-[#e4dcd3] bg-[#f7f3ee] p-[18px] text-[15px] leading-[1.8] whitespace-pre-wrap wrap-anywhere">{essayTemplate[lang]}</div></CatalogModal></Dialog>;
}
