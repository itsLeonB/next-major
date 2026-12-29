import type { DatedEvent } from './calendar-model';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { formatDate, markers, monthName } from './calendar-model';

export const calendarLabel = 'mb-[6px] block text-[14px] font-semibold';
export const calendarSelect =
  'min-h-11 w-full appearance-none min-w-0 rounded-xl border border-[#a09184] bg-white py-[9px] pr-[35px] pl-3 text-[16px] leading-[1.55]';
export const calendarTextButton =
  'min-h-11 text-left text-[14px] font-semibold text-[#9a3717] underline-offset-[3px] hover:underline';
export function CalendarGrid({
  year,
  month,
  today,
  selectedDate,
  events,
  personal,
  years,
  upcoming,
  onMonth,
  onDay,
  onToday,
  onUpcoming,
  children,
}: {
  year: number;
  month: number;
  today: string;
  selectedDate: string;
  events: (DatedEvent & { id: string })[];
  personal?: boolean;
  years: number[];
  upcoming: string;
  onMonth: (year: number, month: number) => void;
  onDay: (date: string) => void;
  onToday: () => void;
  onUpcoming: () => void;
  children?: React.ReactNode;
}) {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate(),
    offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2026, 5, 1 + index)),
    ),
  );
  return (
    <section className="mb-6 min-w-0 rounded-[18px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] p-5 shadow-card backdrop-blur-[10px] backdrop-saturate-[104%] [@media(width<=760px)]:backdrop-blur-[6px] [@media(width<=600px)]:p-4">
      <div className="calendar-month-bar flex min-w-0 items-center justify-between gap-3">
        <h2
          id="calendarMonthTitle"
          tabIndex={-1}
          className="min-w-0 text-[22px] leading-[1.25] font-bold tracking-[-.4px] wrap-anywhere [@media(width<=600px)]:text-[20px]"
        >
          {monthName(month)} {year}
        </h2>
        <div className="flex shrink-0 gap-[6px]">
          {[-1, 1].map((direction) => (
            <Button
              key={direction}
              variant="outline"
              size="icon"
              aria-label={direction < 0 ? 'Previous month' : 'Next month'}
              onClick={() => onMonth(year, month + direction)}
              disabled={
                direction < 0 ? year === 1900 && month === 1 : year === 2200 && month === 12
              }
            >
              <svg
                className="icon size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d={direction < 0 ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
              </svg>
            </Button>
          ))}
        </div>
      </div>
      <div className="calendar-jump-row mt-[14px] mb-[18px] flex flex-wrap items-end gap-x-5 gap-y-[6px] [@media(width<=600px)]:gap-x-[15px] [@media(width<=600px)]:gap-y-[3px]">
        <div className="grid w-[300px] max-w-full grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-[10px] [@media(width<=600px)]:w-full">
          <div className="min-w-0">
            <label htmlFor="calendarMonth" className={calendarLabel}>
              {'Month'}
            </label>
            <select
              id="calendarMonth"
              className={calendarSelect}
              value={month}
              onChange={(event) => onMonth(year, Number(event.target.value))}
            >
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index} value={index + 1}>
                  {monthName(index + 1)}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor="calendarYear" className={calendarLabel}>
              {'Year'}
            </label>
            <select
              id="calendarYear"
              className={calendarSelect}
              value={year}
              onChange={(event) => onMonth(Number(event.target.value), month)}
            >
              {years.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </div>
        </div>
        <button className={calendarTextButton} onClick={onToday}>
          {'This month'}
        </button>
        {upcoming && (
          <button className={calendarTextButton} onClick={onUpcoming}>
            {'Next date'}: {formatDate(upcoming)}
          </button>
        )}
      </div>
      <div className="hidden [@media(width<=380px)]:block">
        <label htmlFor="calendarSelectDate" className={calendarLabel}>
          {'Choose a date'}
        </label>
        <input
          className={calendarSelect}
          id="calendarSelectDate"
          type="date"
          value={selectedDate}
          min="1900-01-01"
          max="2200-12-31"
          onChange={(event) => onDay(event.target.value)}
        />
        <p className="mt-2 text-[14px] leading-[1.6] text-muted-foreground">
          {'Choose a day to see its dates, or read this month’s agenda below.'}
        </p>
      </div>
      <table
        className="calendar-grid block w-full min-w-0 rounded-[10px] border border-[#dce2da] bg-white [@media(width<=380px)]:hidden"

        aria-labelledby="calendarMonthTitle"
      >
        <thead className="block">
          <tr className="grid grid-cols-7 rounded-t-[10px] bg-[#f4eee7] text-[14px] font-semibold text-[#5d5149]">
            {weekdays.map((name) => (
              <th
                key={name}
                scope="col"
                className="min-w-0 px-[2px] py-[9px] text-center font-semibold"
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block">
          {Array.from({ length: Math.ceil((days + offset) / 7) }, (_, week) => (
            <tr
              key={week}

              className="grid grid-cols-7 border-b border-[#e0e5dd] last:border-b-0 [&>td:not(:last-child)]:border-r [&>td]:border-[#e0e5dd]"
            >
              {Array.from({ length: 7 }, (_, weekday) => {
                const number = week * 7 + weekday - offset + 1;
                const base =
                  'relative flex h-[72px] min-h-[68px] w-full min-w-11 flex-col items-center justify-start gap-[5px] px-[5px] py-[7px] text-center text-[16px] text-[#294337] [@media(width<=600px)]:h-16 [@media(width<=600px)]:min-h-16 [@media(width<=600px)]:gap-[3px] [@media(width<=600px)]:px-[2px] [@media(width<=600px)]:py-[6px]';
                if (number < 1 || number > days)
                  return (
                    <td
                      aria-label="Outside this month"
                      key={weekday}
                      className={cn(base, 'min-w-0 bg-[#fafbf9]')}
                    />
                  );
                const date = `${year}-${String(month).padStart(2, '0')}-${String(number).padStart(2, '0')}`,
                  items = markers(events, date);
                return (
                  <td key={weekday} className="min-w-0">
                    <button
                      className={cn(
                        base,
                        'hover:bg-[#f6eee6] active:bg-[#dce9dd] focus-visible:z-1 focus-visible:outline-3 focus-visible:outline-[#2768ad] focus-visible:outline-offset-[-3px]',
                        selectedDate === date &&
                          'bg-[#f4e4d5] font-bold shadow-[inset_0_0_0_2px_#8d6549]',
                      )}
                      onClick={() => onDay(selectedDate === date ? '' : date)}
                      aria-pressed={selectedDate === date}
                      aria-label={`${formatDate(date)}, ${items.length} dated events`}
                    >
                      <span
                        className={cn(
                          'grid size-7 place-items-center rounded-full',
                          today === date && 'bg-[#fbe4d3] font-[750] text-[#8e3214]',
                        )}
                      >
                        {number}
                      </span>
                      <span className="flex min-h-3 max-w-full flex-wrap items-center justify-center gap-x-[3px] gap-y-[2px]">
                        {items.slice(0, 3).map((item) => (
                          <i
                            key={item.id}
                            className={cn(
                              'size-[6px] shrink-0 rounded-full',
                              item.kind === 'personal' ? 'bg-[#b44d22]' : 'bg-[#32704e]',
                            )}
                            aria-hidden="true"
                          />
                        ))}
                        {items.length > 3 && (
                          <small className="text-[11px] leading-none font-[650]">
                            +{items.length - 3}
                          </small>
                        )}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="calendar-legend mt-[14px] flex flex-wrap gap-x-[18px] gap-y-[6px] text-[14px] leading-[1.6] text-muted-foreground [@media(width<=380px)]:hidden">
        <span className="flex items-center gap-[7px]">
          <i className="size-[6px] rounded-full bg-[#32704e]" aria-hidden="true" />
          {'Official date'}
        </span>
        {personal && (
          <span className="flex items-center gap-[7px]">
            <i className="size-[6px] rounded-full bg-[#b44d22]" aria-hidden="true" />
            {'Personal dates'}
          </span>
        )}
        <p className="basis-full">
          {'Dots show opening, closing, or personal dates. Month references are in the agenda.'}
        </p>
      </div>
      {children}
    </section>
  );
}
