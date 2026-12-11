import { Badge } from '../../components/ui/badge';
import type { MouseEvent } from 'react';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { Logo } from '../catalog/catalog-display';
import { SavePlanButton } from '../plans/save-button';
import { cn } from '../../lib/utils';
import type { Language } from '../catalog/source';
import type { PublicCalendarEvent } from '../../db/calendar.server';
import { formatDate, monthName, status } from './calendar-model';

export function CalendarCard({ event, language, today, onDetail, onDownload }: { event: PublicCalendarEvent; language: Language; today: string; onDetail: (event: MouseEvent<HTMLButtonElement>) => void; onDownload: () => void }) {
  const t = (id: string, en: string) => language === 'en' ? en : id;
  const state = status(event, today) as 'reference' | 'closed' | 'upcoming' | 'deadline' | 'open', reference = event.kind === 'reference';
  const label = { reference: t('Referensi bulan','Reference month'), closed: t('Siklus sudah tutup','Cycle closed'), upcoming: t('Akan datang','Upcoming'), deadline: t('Tanggal resmi hari ini','Official date today'), open: t('Dalam periode pendaftaran','Within application window') }[state];
  const date = reference ? `${event.months.map(month => monthName(month, language)).join(', ')} ${event.year}` : event.start === event.end ? formatDate(event.start, language) : `${formatDate(event.start, language)} – ${formatDate(event.end, language)}`;
  return <article aria-label={event.title} data-calendar-event={event.id} className="calendar-record motion-element min-w-0 rounded-[14px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,rgba(255,255,255,.7),rgba(255,255,255,0)_72%)] p-[21px] [box-shadow:var(--shadow-card)] backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:backdrop-blur-[6px] [@media(width<=600px)]:p-[18px]">
    <div className="mb-[14px] flex min-w-0 flex-wrap items-center justify-between gap-[10px] [&_.institution-logo]:h-[46px]"><Logo opportunity={event.opportunity}/><Badge className={cn('inline-flex max-w-full items-center gap-[5px] rounded-[5px] px-2 py-1 text-[14px] leading-[1.5] font-semibold', state === 'closed' ? 'bg-[#fff0e6] text-[#9b3515]' : 'bg-[#f4eee7] text-[#5d5149]')}>{label}</Badge></div>
    <h3 className="mb-[6px] text-[20px] leading-[1.4] font-bold tracking-[-.3px] wrap-anywhere"><button onClick={onDetail} className="min-h-11 max-w-full rounded-[3px] text-left leading-[inherit] tracking-[inherit] wrap-anywhere underline-offset-4 hover:text-[#9a3717] hover:underline active:bg-[#fff0df] focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-offset-4">{event.opportunity.name}</button></h3>
    <p className="mb-3 text-[14px] leading-[1.6] text-muted-foreground">{event.title}</p>
    <p className="my-[13px] flex items-start gap-2 text-[16px] leading-[1.5] text-[#5d5149] [&>.icon]:mt-[3px] [&>.icon]:size-[18px] [&>.icon]:shrink-0"><Icon name="calendar"/><strong className="min-w-0 wrap-anywhere">{date}</strong></p>
    <p className="text-[14px] leading-[1.65] whitespace-pre-wrap text-muted-foreground wrap-anywhere">{event.note}</p>
    <div className="calendar-provenance mt-4 border-t border-[#e5e5dc] pt-3 text-[14px] leading-[1.6] text-[#605a4e] wrap-anywhere">{reference ? t('Referensi PDF 2026','2026 PDF reference') : t('Tanggal resmi','Official dates')}{event.sourcePage ? ` · ${t('halaman','page')} ${event.sourcePage}` : ''}{event.checkedAt ? ` · ${t('Diperiksa','Checked')} ${formatDate(event.checkedAt, language)}` : ''}</div>
    <div className="calendar-record-actions mt-4 flex flex-wrap items-center gap-x-[13px] gap-y-2 [&_button]:min-h-11 [&_button]:text-[14px] [&_button]:whitespace-normal [&_button>.icon]:hidden"><Button variant="outline" onClick={onDetail}>{t('Detail peluang','Opportunity details')}</Button><SavePlanButton opportunityId={event.programId} name={event.opportunity.name}>{t('Simpan','Save')}</SavePlanButton>{!reference && <button className="min-h-11 text-[14px] font-semibold text-[#9a3717] hover:underline" onClick={onDownload}>{t('Unduh .ics','Download .ics')}</button>}</div>
    {event.sourceUrl ? <a className="mt-[6px] inline-flex min-h-11 items-center gap-[6px] py-2 text-[14px] leading-[1.5] text-[#5d5149] underline underline-offset-[3px] hover:decoration-2 [&>.icon]:size-[15px] [&>.icon]:shrink-0" href={event.sourceUrl} target="_blank" rel="noopener noreferrer">{t('Periksa sumber resmi','Check official source')}<Icon name="external"/><span className="sr-only">{t('(tab baru)','(new tab)')}</span></a> : <p className="mt-[14px] text-[14px] leading-[1.6] text-[#635b47] wrap-anywhere">{event.sourceLabel} · {t('Tahun referensi tidak diperbarui otomatis.','The reference year is not rolled forward automatically.')}</p>}
  </article>;
}
