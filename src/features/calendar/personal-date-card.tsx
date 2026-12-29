import { Badge } from '../../components/ui/badge';
import type { MouseEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { Button, buttonVariants } from '../../components/ui/button';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { formatDate, status } from './calendar-model';
import type { PersonalDate } from './private-calendar';

export function PersonalDateCard({
  event,
  today,
  onEdit,
  onRemove,
  download,
}: {
  event: PersonalDate;
  today: string;
  onEdit: (element: HTMLElement) => void;
  onRemove: (element: HTMLElement) => void;
  download: React.ReactNode;
}) {
  const state = status(event, today),
    isEvent = event.subtype === 'event',
    isTask = event.subtype === 'task';
  const label = isEvent ? 'Personal event' : isTask ? 'Personal task' : 'Personal target';
  const stateLabel =
    state === 'past'
      ? 'Past event'
      : state === 'overdue'
        ? 'Past your due date'
        : state === 'today'
          ? 'Today'
          : 'Scheduled';
  const title = isEvent || isTask ? event.title : event.plan?.source.name || event.title;
  const date =
    event.start === event.end
      ? formatDate(event.start)
      : `${formatDate(event.start)} – ${formatDate(event.end)}`;
  const planLink = (children: React.ReactNode, className: string) =>
    event.plan ? (
      <Link to="/plans/$planId" params={{ planId: event.plan.id }} className={className}>
        {children}
      </Link>
    ) : (
      children
    );
  const edit = (action: MouseEvent<HTMLButtonElement>) => onEdit(action.currentTarget);
  return (
    <article
      aria-label={title}
      data-calendar-event={event.id}
      className="calendar-record motion-element min-w-0 rounded-[14px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,rgba(255,255,255,.7),rgba(255,255,255,0)_72%)] p-[21px] [box-shadow:var(--shadow-card)] backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:backdrop-blur-[6px] [@media(width<=600px)]:p-[18px]"
    >
      <div className="mb-[14px] flex min-w-0 flex-wrap items-center justify-between gap-[10px]">
        <span
          className="grid size-[42px] shrink-0 place-items-center rounded-[11px] bg-[#fff0e6] text-[#9b3515] [&>.icon]:size-[22px]"
          aria-hidden="true"
        >
          <Icon name={isTask ? 'document' : isEvent ? 'calendar' : 'flag'} />
        </span>
        <Badge
          className={cn(
            'inline-flex max-w-full items-center gap-[5px] rounded-[5px] px-2 py-1 text-[14px] leading-[1.5] font-semibold',
            state === 'overdue' ? 'bg-[#fff0e6] text-[#9b3515]' : 'bg-[#f4eee7] text-[#5d5149]',
          )}
        >
          {label} · {stateLabel}
        </Badge>
      </div>
      <h3 className="mb-[6px] text-[20px] leading-[1.4] font-bold tracking-[-.3px] wrap-anywhere">
        {isEvent || isTask ? (
          <button
            className="min-h-11 max-w-full rounded-[3px] text-left leading-[inherit] tracking-[inherit] wrap-anywhere underline-offset-4 hover:text-[#9a3717] hover:underline focus-visible:outline-3 focus-visible:outline-ring focus-visible:outline-offset-4"
            onClick={edit}
          >
            {title}
          </button>
        ) : (
          planLink(title, 'inline-flex min-h-11 items-center hover:underline')
        )}
      </h3>
      {event.plan && (isEvent || isTask) && (
        <p className="my-2 text-[14px] leading-[1.6] text-muted-foreground wrap-anywhere">
          {'Linked plan'}:{' '}
          {event.plan.archived
            ? event.plan.source.name
            : planLink(
                event.plan.source.name,
                'inline-flex min-h-11 items-center py-1 text-[14px] font-[650] text-[#9b3515] hover:underline',
              )}
        </p>
      )}
      <p className="my-[13px] flex items-start gap-2 text-[16px] leading-[1.5] text-[#5d5149] [&>.icon]:mt-[3px] [&>.icon]:size-[18px] [&>.icon]:shrink-0">
        <Icon name="calendar" />
        <strong className="min-w-0 wrap-anywhere">{date}</strong>
      </p>
      <p className="-mt-[5px] mb-3 text-[14px] text-[#526154]">
        {event.allDay ? 'All day' : `${event.time} – ${event.endTime} · Local time`}
      </p>
      {event.location && (
        <p className="mb-3 flex items-start gap-[7px] text-[14px] leading-[1.6] text-[#526154] wrap-anywhere [&>.icon]:mt-[3px] [&>.icon]:size-[18px] [&>.icon]:shrink-0">
          <Icon name="location" />
          {event.location}
        </p>
      )}
      {event.note && (
        <p className="text-[14px] leading-[1.65] whitespace-pre-wrap text-muted-foreground wrap-anywhere">
          {event.note}
        </p>
      )}
      <div className="calendar-provenance mt-4 border-t border-[#e5e5dc] pt-3 text-[14px] leading-[1.6] text-[#605a4e] wrap-anywhere">
        {'Added by you · For personal planning'}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-[13px] gap-y-2 [&_button]:min-h-11 [&_button]:text-[14px]">
        {isEvent || isTask ? (
          <Button variant="outline" onClick={edit}>
            {isEvent ? 'Edit event' : 'Edit task'}
          </Button>
        ) : (
          planLink('Open plan', buttonVariants({ variant: 'outline' }))
        )}
        {isEvent && (
          <button
            className="min-h-11 text-[14px] font-[650] text-[#943d29] hover:underline"
            onClick={(event) => onRemove(event.currentTarget)}
          >
            {'Delete event'}
          </button>
        )}
        {download}
      </div>
      {event.url && (
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-[6px] inline-flex min-h-11 items-center gap-[6px] py-2 text-[14px] leading-[1.5] text-[#5d5149] underline underline-offset-[3px] [&>.icon]:size-[15px]"
        >
          {'Open your link'}
          <Icon name="external" />
          <span className="sr-only">{'(new tab)'}</span>
        </a>
      )}
    </article>
  );
}
