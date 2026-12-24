import { Badge } from '../../components/ui/badge';
import type { MouseEvent } from 'react';
import { Button } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { Logo } from '../catalog/catalog-display';
import { SavePlanButton } from '../plans/save-button';
import { cn } from '../../lib/utils';

import type { PublicCalendarEvent } from '../../db/calendar.server';
import { formatDate, monthName, status } from './calendar-model';

export function CalendarCard({ event, today, onDetail, onDownload }: { event: PublicCalendarEvent;  today: string; onDetail: (event: MouseEvent<HTMLButtonElement>) => void; onDownload: () => void }) {
  const state = status(event, today) as 'reference' | 'closed' | 'upcoming' | 'deadline' | 'open', reference = event.kind === 'reference';
  const label = { reference: 'Reference month', closed: 'Cycle closed', upcoming: 'Upcoming', deadline: 'Official date today', open: 'Within application window' }[state];
  const date = reference ? `${event.months.map(month => monthName(month)).join(', ')} ${event.year}` : event.start === event.end ? formatDate(event.start) : `${formatDate(event.start)} – ${formatDate(event.end)}`;
  return <article aria-label={event.title} data-calendar-event={event.id} className="calendar-record motion-element min-w-0 rounded-[14px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,rgba(255,255,255,.7),rgba(255,255,255,0)_72%)] p-[21px] [box-shadow:var(--shadow-card)] backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:backdrop-blur-[6px] [@media(width<=600px)]:p-[18px]">
    <div className="mb-[14px] flex min-w-0 flex-wrap items-center justify-between gap-[10px] [&_.institution-logo]:h-[46px]"><Logo opportunity={event.opportunity}/><Badge className={cn('inline-flex max-w-full items-center gap-[5px] rounded-[5px] px-2 py-1 text-[14px] leading-[1.5] font-semibold', state === 'closed' ? 'bg-[#fff0e6] text-[#9b3515]' : 'bg-[#f4eee7] text-[#5d5149]')}>{label}</Badge></div>
    <h3 className="mb-[6px] text-[20px] leading-[1.4] font-bold tracking-[-.3px] wrap-anywhere"><button onClick={onDetail} className="min-h-11 max-w-full rounded-[3px] text-left leading-[inherit] tracking-[inherit] wrap-anywhere underline-offset-4 hover:text-[#9a3717] hover:underline active:bg-[#fff0df] focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-offset-4">{event.opportunity.name}</button></h3>
    <p className="mb-3 text-[14px] leading-[1.6] text-muted-foreground">{event.title}</p>
    <p className="my-[13px] flex items-start gap-2 text-[16px] leading-[1.5] text-[#5d5149] [&>.icon]:mt-[3px] [&>.icon]:size-[18px] [&>.icon]:shrink-0"><Icon name="calendar"/><strong className="min-w-0 wrap-anywhere">{date}</strong></p>
    <p className="text-[14px] leading-[1.65] whitespace-pre-wrap text-muted-foreground wrap-anywhere">{event.note}</p>
    <div className="calendar-provenance mt-4 border-t border-[#e5e5dc] pt-3 text-[14px] leading-[1.6] text-[#605a4e] wrap-anywhere">{reference ? '2026 PDF reference' : 'Official dates'}{event.sourcePage ? ` · page ${event.sourcePage}` : ''}{event.checkedAt ? ` · Checked ${formatDate(event.checkedAt)}` : ''}</div>
    <div className="calendar-record-actions mt-4 flex flex-wrap items-center gap-x-[13px] gap-y-2 [&_button]:min-h-11 [&_button]:text-[14px] [&_button]:whitespace-normal [&_button>.icon]:hidden"><Button variant="outline" onClick={onDetail}>{'Opportunity details'}</Button><SavePlanButton opportunityId={event.programId} name={event.opportunity.name}>{'Save'}</SavePlanButton>{!reference && <button className="min-h-11 text-[14px] font-semibold text-[#9a3717] hover:underline" onClick={onDownload}>{'Download .ics'}</button>}</div>
    {event.sourceUrl ? <a className="mt-[6px] inline-flex min-h-11 items-center gap-[6px] py-2 text-[14px] leading-[1.5] text-[#5d5149] underline underline-offset-[3px] hover:decoration-2 [&>.icon]:size-[15px] [&>.icon]:shrink-0" href={event.sourceUrl} target="_blank" rel="noopener noreferrer">{'Check official source'}<Icon name="external"/><span className="sr-only">{'(new tab)'}</span></a> : <p className="mt-[14px] text-[14px] leading-[1.6] text-[#635b47] wrap-anywhere">{event.sourceLabel} · {'The reference year is not rolled forward automatically.'}</p>}
  </article>;
}
