import { useMotion } from '../../lib/motion';
import { Empty } from '../../components/ui/empty';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryErrorResetBoundary, useSuspenseQuery } from '@tanstack/react-query';
import { useHydrated, useRouter } from '@tanstack/react-router';
import { Route } from '../../routes/calendar';
import { animateListMove } from '../../lib/list-motion';
import { calendarQuery } from './calendar.queries';
import { calendarSearch, type CalendarSearch } from './calendar-source';
import {
  includesDay,
  inMonth,
  roundSchedule,
  localToday,
  markers,
  nextDate,
  shiftMonth,
  validDate,
  formatDate,
} from './calendar-model';
import { CalendarHeader } from './calendar-header';
import { CalendarCard } from './calendar-card';
import { CalendarGrid, calendarLabel, calendarSelect, calendarTextButton } from './calendar-grid';
import { Button } from '../../components/ui/button';
import { Footer } from '../../components/footer';
import { Input } from '../../components/ui/input';
import { Field, FieldGroup } from '../../components/ui/field';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { Dialog } from '../../components/ui/dialog';
import { OpportunityDetail, RoundDetails } from '../catalog/catalog-dialogs';
import { useStudent } from '../auth/auth-provider';
import { LoginDialog } from '../auth/login-dialog';
import { usePlanAccount } from '../plans/use-plan-account';
import { isOpenPlan, plansQuery } from '../plans/plans.queries';
import { tasksQuery } from '../tasks/tasks.queries';
import { TaskEditor } from '../tasks/tasks-section';
import { personalEventsQuery, type PersonalEvent } from './personal-events.queries';
import { personalDates } from './private-calendar';
import { PersonalDateCard } from './personal-date-card';
import { EventEditor, EventDelete } from './event-editor';
import { PersonalCalendarDownload } from './personal-calendar-download';
import { calendarICS, type DownloadDate } from './calendar-download';
import { downloadFile } from '../../lib/download';
import { DownloadFeedback } from '../downloads/download-feedback';

export function CalendarPage() {
  const { data } = useSuspenseQuery(calendarQuery());
  const { sessionId, ready } = useStudent();
  return sessionId && ready ? (
    <StudentCalendar key={sessionId} sessionId={sessionId} data={data} />
  ) : (
    <CalendarView data={data} />
  );
}
function StudentCalendar({ sessionId, data }: { sessionId: string; data: CalendarData }) {
  const plans = useQuery(plansQuery(sessionId)),
    tasks = useQuery(tasksQuery(sessionId)),
    events = useQuery(personalEventsQuery(sessionId));
  return (
    <CalendarView
      data={data}
      privateData={{
        sessionId,
        plans: plans.data ?? [],
        tasks: tasks.data ?? [],
        events: events.data ?? [],
        pending: plans.isPending || tasks.isPending || events.isPending,
        error: plans.isError || tasks.isError || events.isError,
        retry: () => {
          void plans.refetch();
          void tasks.refetch();
          void events.refetch();
        },
      }}
    />
  );
}
type CalendarData = Awaited<ReturnType<typeof import('./calendar.functions').getCalendar>>;
type PrivateData = {
  sessionId: string;
  plans: Awaited<ReturnType<typeof import('../plans/plans.functions').getPlans>>;
  tasks: import('../tasks/tasks.queries').Task[];
  events: PersonalEvent[];
  pending: boolean;
  error: boolean;
  retry: () => void;
};
function CalendarView({ data, privateData }: { data: CalendarData; privateData?: PrivateData }) {
  const search = Route.useSearch(),
    navigate = Route.useNavigate();
  const motion = useMotion();
  const { q, country, kind, saved, day: routeDay, opportunity } = search;
  const { account } = usePlanAccount();
  const personal = personalDates(
    privateData?.plans ?? [],
    privateData?.tasks ?? [],
    privateData?.events ?? [],
  );
  const [editor, setEditor] = useState<{ id: string; event?: PersonalEvent; date: string } | null>(
    null,
  );
  const currentEditor = useRef(editor);
  useLayoutEffect(() => {
    currentEditor.current = editor;
  }, [editor]);
  const [taskEditor, setTaskEditor] = useState<{
    task: import('../tasks/tasks.queries').Task;
  } | null>(null);
  const currentTaskEditor = useRef(taskEditor);
  useLayoutEffect(() => {
    currentTaskEditor.current = taskEditor;
  }, [taskEditor]);
  const [removing, setRemoving] = useState<{ event: PersonalEvent } | null>(null);
  const currentRemoving = useRef(removing);
  useLayoutEffect(() => {
    currentRemoving.current = removing;
  }, [removing]);
  const addButton = useRef<HTMLButtonElement>(null);
  const mounted = useHydrated();
  const today = mounted ? localToday() : '';
  const [filtersOpen, setFiltersOpen] = useState(false),
    [choice, setChoice] = useState(country),
    [savedChoice, setSavedChoice] = useState(saved);
  const [detail, setDetail] = useState<string | null>(null),
    [announcement, setAnnouncement] = useState('');
  const [downloadMessage, setDownloadMessage] = useState<{
    message: string;
    sequence: number;
  } | null>(null);
  const filterButton = useRef<HTMLButtonElement>(null),
    countrySelect = useRef<HTMLSelectElement>(null),
    searchInput = useRef<HTMLInputElement>(null);
  const focusReturn = useRef<HTMLElement>(null),
    agenda = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, { x: number; y: number }> | null>(null);
  const emptyPanel = useRef<HTMLDivElement>(null),
    privateEmpty = useRef<HTMLDivElement>(null);
  const countries = [
    ...new Map<string, { id: string; name: string }>([
      ...data.countries.map((country) => [country.id, country] as const),
      ...(privateData?.plans
        .filter((plan) => personal.some((event) => event.plan?.id === plan.id))
        .map(
          (plan) =>
            [plan.source.country, { id: plan.source.country, name: plan.country.en }] as const,
        ) ?? []),
    ]).values(),
  ];
  const linked = data.events.filter((event) => event.programId === opportunity);
  const next = nextDate(linked, today);
  const day =
    routeDay ||
    (search.year === undefined && search.month === undefined && opportunity ? next : '');
  const linkedDate = next || linked[0]?.start || today;
  const anchor = day || (opportunity ? linkedDate : today);
  const year = day ? Number(day.slice(0, 4)) : (search.year ?? Number(anchor.slice(0, 4)));
  const month = day ? Number(day.slice(5, 7)) : (search.month ?? Number(anchor.slice(5, 7)));
  const query =
    q ||
    (opportunity ? data.opportunities.find((item) => item.id === opportunity)?.name || '' : '');
  const term = query.trim().toLocaleLowerCase('en-GB');
  const savedPlan = (item: CalendarData['schedules'][number]) =>
    privateData?.plans.some((plan) => isOpenPlan(plan, item.id, item.kind));
  const matches = (name: string) => name.toLocaleLowerCase('en-GB').includes(term);
  const cards = new Map(data.events.map((event) => [event.id, event]));
  const allSchedules = data.schedules.map((item) => ({
    ...item,
    rounds: item.rounds.map((round) => {
      const schedule = roundSchedule(round);
      const events = schedule.events.map((date) => {
        const id = `catalog_${item.id}_${round.id}_${date.key}`;
        return (
          cards.get(id) ?? {
            ...date,
            id,
            kind: 'official' as const,
            subtype: 'event' as const,
            opportunity: { name: item.name },
          }
        );
      });
      return { ...round, references: schedule.references, events };
    }),
  }));
  const activeSchedules = allSchedules
    .flatMap((item) => item.rounds)
    .filter((round) => round.events.some((event) => event.end >= today)).length;
  const schedules = allSchedules
    .filter(
      (item) =>
        kind !== 'personal' &&
        (!saved || !privateData || savedPlan(item)) &&
        (!country || item.destinations.includes(country)),
    )
    .map((item) => ({
      ...item,
      rounds: item.rounds.filter(
        (round) =>
          !term ||
          matches(item.name) ||
          matches(item.provider) ||
          round.events.some((event) =>
            matches([item.name, item.provider, event.title, event.note].join(' ')),
          ) ||
          [round, ...(round.routes ?? [])].some(
            (record) =>
              matches(record.name) || record.milestones?.some((event) => matches(event.name)),
          ),
      ),
    }));
  const catalogDays = schedules.flatMap((item) => item.rounds.flatMap((round) => round.events));
  const agendaRounds = schedules
    .map((item) => ({
      ...item,
      rounds: day
        ? item.rounds.filter((round) => round.events.some((event) => includesDay(event, day)))
        : item.rounds,
    }))
    .filter((item) => item.rounds.length);
  const matchesPersonal = (event: import('./private-calendar').PersonalDate) =>
    kind !== 'official' &&
    (!country || event.plan?.source.country === country) &&
    (!saved || (event.plan && !event.plan.archived)) &&
    (!term ||
      `${event.plan?.source.name ?? ''} ${event.plan?.source.en.provider ?? ''} ${event.title} ${event.location} ${event.note}`
        .toLocaleLowerCase('en-GB')
        .includes(term));
  const privateFiltered = personal.filter(matchesPersonal);
  const personalList = privateFiltered
    .filter((event) => inMonth(event, year, month) && (!day || includesDay(event, day)))
    .sort((a, b) => a.start.localeCompare(b.start));
  const publicDates = catalogDays.filter((event) => inMonth(event, year, month));
  const exact = publicDates.filter((event) => 'programId' in event);
  const dated = [...publicDates, ...privateFiltered.filter((event) => inMonth(event, year, month))];
  const list = (day ? markers(exact, day) : [...exact]).sort((a, b) =>
    a.start.localeCompare(b.start),
  );
  const filename = `NextMajor_Calendar_${year}-${String(month).padStart(2, '0')}.ics`;
  const exportDates = (events: DownloadDate[]) => {
    downloadFile({ filename, content: calendarICS(events), type: 'text/calendar;charset=utf-8' });
    setDownloadMessage((previous) => ({
      message: 'The calendar file is ready to import into your calendar app.',
      sequence: (previous?.sequence ?? 0) + 1,
    }));
  };
  const prefix = day || `${year}-${String(month).padStart(2, '0')}`;
  const catalogReferences = schedules.flatMap((item) =>
    item.rounds.flatMap((round) => round.references),
  );
  const references = day
    ? []
    : catalogReferences.filter((reference) =>
        'name' in reference
          ? term && matches(reference.name)
          : reference.start <= prefix && prefix <= reference.end,
      );
  const catalogCount =
    references.length +
    catalogDays.filter(
      (event) =>
        event.start.slice(0, prefix.length) <= prefix &&
        event.end.slice(0, prefix.length) >= prefix,
    ).length;
  const upcoming = nextDate([...privateFiltered, ...catalogDays], today);
  const referenceYears = catalogReferences.flatMap((reference) => {
    if ('name' in reference) return [];
    const start = Number(reference.start.slice(0, 4)),
      end = Number(reference.end.slice(0, 4));
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  });
  const years = [
    ...new Set([
      ...referenceYears,
      2026,
      2027,
      Number(today.slice(0, 4)) - 1,
      Number(today.slice(0, 4)),
      Number(today.slice(0, 4)) + 1,
      Number(today.slice(0, 4)) + 2,
      year,
      ...catalogDays.flatMap((event) => [
        Number(event.start.slice(0, 4)),
        Number(event.end.slice(0, 4)),
      ]),
      ...personal.flatMap((event) => [event.year, Number(event.end.slice(0, 4))]),
      ...data.events.flatMap((event) => [event.year, Number(event.end.slice(0, 4)) || event.year]),
    ]),
  ]
    .filter((value) => value >= 1900 && value <= 2200)
    .sort((a, b) => a - b);
  const remember = () => {
    previous.current = new Map(
      Array.from(agenda.current?.querySelectorAll<HTMLElement>('[data-calendar-event]') || []).map(
        (element) => {
          const rect = element.getBoundingClientRect();
          return [element.dataset.calendarEvent!, { x: rect.x + scrollX, y: rect.y + scrollY }];
        },
      ),
    );
  };
  useLayoutEffect(() => {
    if (!today) return;
    const animations: Animation[] = [];
    const options = { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' };
    if (
      previous.current &&
      motion !== 'off' &&
      !matchMedia('(prefers-reduced-motion:reduce)').matches
    ) {
      for (const element of agenda.current?.querySelectorAll<HTMLElement>(
        '[data-calendar-event]',
      ) || []) {
        const rect = element.getBoundingClientRect(),
          old = previous.current.get(element.dataset.calendarEvent!);
        if (rect.bottom < 0 || rect.top > innerHeight + 120) continue;
        if (!old)
          animations.push(
            element.animate(
              [
                { opacity: 0.65, transform: 'translateY(6px)' },
                { opacity: 1, transform: 'none' },
              ],
              options,
            ),
          );
        else {
          const movement = animateListMove(element, old, {
            x: rect.x + scrollX,
            y: rect.y + scrollY,
          });
          if (movement) animations.push(movement);
        }
      }
      if (previous.current.size && !list.length && emptyPanel.current)
        animations.push(
          emptyPanel.current.animate(
            [
              { opacity: 0.65, transform: 'translateY(4px)' },
              { opacity: 1, transform: 'none' },
            ],
            options,
          ),
        );
      if (previous.current.size && !personalList.length && privateEmpty.current)
        animations.push(
          privateEmpty.current.animate(
            [
              { opacity: 0.65, transform: 'translateY(4px)' },
              { opacity: 1, transform: 'none' },
            ],
            options,
          ),
        );
    }
    remember();
    return () => animations.forEach((animation) => animation.cancel());
  }, [
    data,
    q,
    country,
    kind,
    saved,
    day,
    year,
    month,
    filtersOpen,
    motion,
    today,
    list.length,
    personalList.length,
    privateData?.events,
    privateData?.tasks,
    privateData?.plans,
  ]);
  const update = async (changes: Partial<CalendarSearch>) => {
    remember();
    await navigate({
      search: { ...search, year, month, q: query, day, ...changes },
      replace: true,
      resetScroll: false,
    });
  };
  const changeMonth = (year: number, month: number) =>
    void update({ ...shiftMonth(year, month, 0), day: '' });
  const selectDay = (date: string) => {
    if (date && !validDate(date)) return;
    void update({
      day: date,
      ...(date ? { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) } : {}),
    });
  };
  const goUpcoming = () => {
    if (upcoming) selectDay(upcoming);
  };
  const goToSavedDate = (date: string) => {
    if (!validDate(date)) return;
    if (!focusReturn.current?.isConnected) focusReturn.current = addButton.current;
    setChoice('');
    setSavedChoice(false);
    setFiltersOpen(false);
    void update({
      day: date,
      year: Number(date.slice(0, 4)),
      month: Number(date.slice(5, 7)),
      kind: 'all',
      q: '',
      country: '',
      saved: false,
      opportunity: '',
    });
  };
  const reset = () =>
    void update({ ...calendarSearch.parse({}), year, month }).then(() =>
      searchInput.current?.focus(),
    );
  const addEvent = (element: HTMLElement) => {
    focusReturn.current = element;
    setAnnouncement('');
    setEditor({
      id: crypto.randomUUID(),
      date:
        day ||
        (today.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}`
          ? today
          : `${year}-${String(month).padStart(2, '0')}-01`),
    });
  };
  const addAction = (
    className?: string,
    empty = false,
    returnFocus?: React.RefObject<HTMLButtonElement | null>,
  ) =>
    privateData ? (
      <Button
        ref={returnFocus}
        variant="outline"
        className={className}
        onClick={(event) => addEvent(event.currentTarget)}
      >
        <Icon name="plus" />
        {empty ? 'Add a personal event' : 'Add event'}
      </Button>
    ) : (
      <LoginDialog trigger={<Button variant="outline" className={className} />}>
        <Icon name="plus" />
        {empty ? 'Add a personal event' : 'Add event'}
      </LoginDialog>
    );
  if (!today) return <CalendarLoading />;
  return (
    <div ref={agenda}>
      <CalendarHeader
        count={activeSchedules}
        personalCount={privateData ? personal.length : undefined}
        action={
          privateData ? (
            <Button
              className="[@media(width<=540px)]:w-full"
              onClick={(event) => addEvent(event.currentTarget)}
            >
              <Icon name="plus" />
              {'Add event'}
            </Button>
          ) : undefined
        }
      />
      <section className="mb-[22px] min-w-0" aria-label={'Calendar filters'}>
        <div className="calendar-search-line grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <div className="min-w-0">
            <label htmlFor="calendarSearch" className={calendarLabel}>
              {'Search the calendar'}
            </label>
            <div className="flex min-h-12 min-w-0 items-center gap-[9px] rounded-xl border border-[#a09184] bg-card bg-[linear-gradient(110deg,#ffffffb3,transparent)] px-3 shadow-control focus-within:outline-3 focus-within:outline-[#2768ad] focus-within:outline-offset-3 [&>.icon]:text-muted-foreground">
              <Icon name="search" />
              <Input
                ref={searchInput}
                id="calendarSearch"
                type="search"
                autoComplete="off"
                maxLength={200}
                value={query}
                placeholder={'Opportunities, tasks, or events'}
                onChange={(event) => void update({ q: event.target.value, opportunity: '' })}
              />
            </div>
          </div>
          <Button
            ref={filterButton}
            variant="outline"
            className="h-12 gap-[7px] py-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=540px)]:[&_svg]:size-[18px]"
            aria-expanded={filtersOpen}
            aria-controls="calendarFilterPanel"
            onClick={() => {
              remember();
              setChoice(country);
              setSavedChoice(saved);
              setFiltersOpen(!filtersOpen);
            }}
          >
            <Icon name="filter" />
            {'Filters'}
            {(country || (privateData && saved)) && (
              <span aria-hidden="true" className="rounded-[5px] bg-muted px-[6px] text-[12px]">
                {Number(Boolean(country)) + Number(Boolean(privateData && saved))}
              </span>
            )}
          </Button>
        </div>
        {filtersOpen && (
          <form
            id="calendarFilterPanel"
            aria-label={'Calendar filter choices'}
            className={cn(
              'motion-element mt-[14px] grid grid-cols-[minmax(0,1fr)_auto] items-end gap-[14px] rounded-2xl border border-white/[.94] bg-card bg-[linear-gradient(110deg,#ffffffb3,transparent)] p-4 shadow-control backdrop-blur-[12px] backdrop-saturate-[104%] motion-safe:animate-calendar-filter [@media(width<=760px)]:grid-cols-1 [@media(width<=540px)]:gap-[13px] [@media(width<=540px)]:p-[14px]',
              privateData &&
                'grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] [&>[data-slot=field-group]>[data-slot=field]:last-child]:col-span-full [@media(760px<width<=1100px)]:grid-cols-2',
            )}
            onSubmit={(event) => {
              event.preventDefault();
              remember();
              setFiltersOpen(false);
              void update({ country: choice, saved: savedChoice }).then(() => {
                filterButton.current?.focus();
                setAnnouncement('Filters applied.');
              });
            }}
          >
            <FieldGroup className="contents">
              <Field className="block min-w-0">
                <label className={calendarLabel} htmlFor="calendarCountry">
                  {'Destination'}
                </label>
                <select
                  ref={countrySelect}
                  id="calendarCountry"
                  className={cn(calendarSelect, 'min-h-[46px] py-[11px]')}
                  value={choice}
                  onChange={(event) => setChoice(event.target.value)}
                >
                  <option value="">{'All destinations'}</option>
                  {[...countries]
                    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB'))
                    .map((value) => (
                      <option key={value.id} value={value.id}>
                        {value.name}
                      </option>
                    ))}
                </select>
              </Field>
              {privateData && (
                <Field className="contents">
                  <label className="flex min-h-[46px] items-center gap-[9px] text-[14px]">
                    <input
                      type="checkbox"
                      className="size-[18px] accent-[#9a3717]"
                      checked={savedChoice}
                      onChange={(event) => setSavedChoice(event.target.checked)}
                    />
                    {'Saved opportunities only'}
                  </label>
                </Field>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setChoice('');
                    setSavedChoice(false);
                    countrySelect.current?.focus();
                  }}
                >
                  {'Reset choices'}
                </Button>
                <Button type="submit">{'Apply filters'}</Button>
              </div>
            </FieldGroup>
          </form>
        )}
        <div className="mt-[14px] flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <ToggleGroup
            aria-label={'Date sources'}
            value={[kind]}
            onValueChange={(values) => {
              if (values[0] === 'all' || values[0] === 'official' || values[0] === 'personal')
                void update({ kind: values[0], day: '' });
            }}
          >
            <ToggleGroupItem value="all">{'All'}</ToggleGroupItem>
            <ToggleGroupItem value="official">{'Official'}</ToggleGroupItem>
            {privateData && <ToggleGroupItem value="personal">{'Personal'}</ToggleGroupItem>}
          </ToggleGroup>
          {(query || country || (privateData && saved)) && (
            <button className={calendarTextButton} onClick={reset}>
              {'Clear filters'}
            </button>
          )}
        </div>
        {country && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label={'Applied filters'}>
            <button
              className="flex min-h-11 items-center gap-3 rounded-lg border border-[#cbbbad] bg-muted px-3 py-2 text-[14px] text-[#594638] hover:bg-[#e8ddd1] [&_.icon]:size-4"
              aria-label={
                'Remove filter ' +
                (countries.find((value) => value.id === country)?.name || country)
              }
              onClick={() => void update({ country: '' }).then(() => filterButton.current?.focus())}
            >
              {countries.find((value) => value.id === country)?.name || country}
              <Icon name="close" />
            </button>
          </div>
        )}
        {privateData && saved && (
          <button
            className={calendarTextButton}
            aria-label={'Remove saved opportunities filter'}
            onClick={() => void update({ saved: false }).then(() => filterButton.current?.focus())}
          >
            {'Saved opportunities'} ×
          </button>
        )}
      </section>
      <CalendarGrid
        year={year}
        month={month}
        today={today}
        selectedDate={day}
        events={dated}
        personal={Boolean(privateData)}
        years={years}
        upcoming={upcoming}
        onMonth={changeMonth}
        onDay={selectDay}
        onToday={() => {
          const [year, month] = today.split('-').map(Number);
          changeMonth(year!, month!);
        }}
        onUpcoming={goUpcoming}
      >
        <div className="calendar-export-row mt-2">
          {privateData ? (
            <PersonalCalendarDownload
              filename={filename}
              disabled={privateData.pending || privateData.error || !dated.length}
              className="min-h-11 px-0 text-left text-[14px]"
              select={(dates) => [
                ...publicDates,
                ...dates.filter((event) => matchesPersonal(event) && inMonth(event, year, month)),
              ]}
            >
              <Icon name="download" />
              {'Download this month’s dates (.ics)'}
            </PersonalCalendarDownload>
          ) : (
            <button
              className="inline-flex min-h-11 items-center gap-[7px] py-2 text-left text-[14px] font-[650] text-[#9b3515] hover:underline disabled:opacity-50"
              disabled={!publicDates.length}
              onClick={() => exportDates(publicDates)}
            >
              <Icon name="download" />
              {'Download this month’s dates (.ics)'}
            </button>
          )}
        </div>
      </CalendarGrid>
      {day && (
        <div className="my-5 flex flex-wrap items-center justify-between gap-x-[18px] gap-y-3 rounded-xl border border-[#d4dfd2] bg-[#edf4e9] px-5 py-[18px] [@media(width<=600px)]:p-[17px]">
          <div className="grid min-w-0 gap-1">
            <strong className="text-[18px]">{formatDate(day)}</strong>
            <span className="text-[14px] text-muted-foreground">
              {'Dates for your selected day'}
            </span>
          </div>
          {privateData && (
            <Button onClick={(event) => addEvent(event.currentTarget)}>
              <Icon name="plus" />
              {'Add event on this date'}
            </Button>
          )}
          <button
            className={calendarTextButton}
            onClick={() =>
              void update({ day: '' }).then(() =>
                document.getElementById('calendarMonthTitle')?.focus({ preventScroll: true }),
              )
            }
          >
            {'Show full month'}
          </button>
        </div>
      )}
      {kind !== 'personal' && (!catalogCount || list.length > 0) && (
        <section className="mt-[26px] min-w-0" aria-labelledby="calendarAgendaTitle">
          <div className="mt-7 mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="calendarAgendaTitle"
                className="mb-[5px] text-[1.25rem] leading-[1.25] font-bold tracking-[-.025em] [@media(width<=540px)]:text-[1.1875rem]"
              >
                {'Official dates and references'}
              </h2>
              <p className="text-[14px] leading-[1.6] text-muted-foreground">
                {day
                  ? 'Official dates for your selected day and references for the same month.'
                  : 'See this month’s schedules. Archived references show approximate months.'}
              </p>
            </div>
          </div>
          <div className="calendar-agenda-grid grid grid-cols-2 gap-4 [@media(760px<width<=1100px)]:grid-cols-1 [@media(width<=600px)]:grid-cols-1">
            {list.length ? (
              list.map((event) => (
                <CalendarCard
                  key={event.id}
                  event={event}
                  today={today}
                  onDownload={() => exportDates([event])}
                  onDetail={(action) => {
                    focusReturn.current = action.currentTarget;
                    setDetail(event.programId);
                  }}
                />
              ))
            ) : (
              <Empty
                ref={emptyPanel}
                className="col-span-full rounded-[14px] border border-dashed border-[#cbd6c7] bg-[#f5f8f1] p-6 text-muted-foreground [@media(width<=600px)]:px-[18px] [@media(width<=600px)]:py-5"
              >
                <h3 className="mb-2 text-[18px] leading-[1.4] font-bold text-[#2c4836]">
                  {'No official dates or references for this selection.'}
                </h3>
                <p className="mb-[14px] max-w-[650px] text-[14px] leading-[1.65]">
                  {'Try another month or source.'}
                </p>
                {query || country || kind !== 'all' ? (
                  <Button variant="outline" onClick={reset}>
                    {'Reset filters'}
                  </Button>
                ) : upcoming ? (
                  <Button variant="outline" onClick={goUpcoming}>
                    {'Go to the next date'}
                  </Button>
                ) : null}
              </Empty>
            )}
          </div>
        </section>
      )}
      {agendaRounds.length > 0 && (
        <section aria-label="Catalog milestones" className="mt-6 grid gap-4">
          <h2 className="text-xl font-bold">
            Application dates and milestones{!day && ' · All years'}
          </h2>
          {agendaRounds.map((item) => (
            <section
              key={item.id}
              aria-label={item.name}
              className="rounded-2xl bg-card p-5 shadow-card"
            >
              <h3 className="text-lg font-bold">{item.name}</h3>
              <RoundDetails rounds={item.rounds} calendar />
            </section>
          ))}
        </section>
      )}
      {kind !== 'official' && (
        <section
          className="calendar-personal-section mt-[26px] min-w-0"
          aria-labelledby="calendarPersonalTitle"
        >
          <div className="mt-7 mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 [@media(width<=760px)]:basis-full">
              <h2
                id="calendarPersonalTitle"
                className="mb-[5px] text-[1.25rem] leading-[1.25] font-bold tracking-[-.025em] [@media(width<=540px)]:text-[1.1875rem]"
              >
                {'Your personal dates'}
              </h2>
              <p className="text-[14px] leading-[1.6] text-muted-foreground">
                {'Events you add, unfinished tasks, and plan targets.'}
              </p>
            </div>
            {addAction('min-h-11 text-[14px]', false, addButton)}
          </div>
          {privateData?.pending && <output className="block">{'Loading personal dates…'}</output>}
          {privateData?.error && (
            <div role="alert">
              <p>{'Could not refresh. Showing the last confirmed data.'}</p>
              <Button variant="outline" onClick={privateData.retry}>
                {'Try again'}
              </Button>
            </div>
          )}
          <div className="calendar-agenda-grid grid grid-cols-2 gap-4 [@media(760px<width<=1100px)]:grid-cols-1 [@media(width<=600px)]:grid-cols-1">
            {personalList.map((event) => (
              <PersonalDateCard
                key={event.id}
                event={event}
                today={today}
                download={
                  <PersonalCalendarDownload
                    filename={filename}
                    className="px-0 text-[14px]"
                    select={(dates) => dates.filter((date) => date.id === event.id)}
                  >
                    {'Download .ics'}
                  </PersonalCalendarDownload>
                }
                onEdit={(element) => {
                  focusReturn.current = element;
                  setAnnouncement('');
                  if (event.subtype === 'event') {
                    const record = privateData?.events.find((item) => item.id === event.originalId);
                    if (record) setEditor({ id: record.id, event: record, date: record.date });
                  } else if (event.subtype === 'task') {
                    const task = privateData?.tasks.find((item) => item.id === event.originalId);
                    if (task) setTaskEditor({ task });
                  }
                }}
                onRemove={(element) => {
                  focusReturn.current = element;
                  setAnnouncement('');
                  const record = privateData?.events.find((item) => item.id === event.originalId);
                  if (record) setRemoving({ event: record });
                }}
              />
            ))}
          </div>
          {!personalList.length && !privateData?.pending && (
            <Empty
              ref={privateEmpty}
              className="rounded-[14px] border border-dashed border-[#e1d0bf] bg-[#fffaf5] p-6 text-muted-foreground [@media(width<=600px)]:px-[18px] [@media(width<=600px)]:py-5"
            >
              <span className="mb-3 grid size-10 place-items-center rounded-[10px] bg-[#f6e8dc] text-[#92431e] [&>.icon]:size-[23px]">
                <Icon name="calendar" />
              </span>
              <h3 className="mb-2 text-[18px] leading-[1.4] font-bold text-[#2c4836]">
                {privateData
                  ? 'No personal dates for this selection.'
                  : 'Sign in to see your personal dates.'}
              </h3>
              <p className="mb-[14px] max-w-[650px] text-[14px] leading-[1.65]">
                {'Add an interview, study session, or another event you want to remember.'}
              </p>
              {addAction(undefined, true)}
            </Empty>
          )}
        </section>
      )}
      <div className="calendar-footnote mt-6 flex items-start gap-2 text-[14px] leading-[1.65] text-muted-foreground [&>.icon]:mt-[2px] [&>.icon]:size-[17px] [&>.icon]:shrink-0">
        <Icon name="shield" />
        <p>
          {
            'ICS files contain official dates, personal targets, tasks, and events. Month references are never exported as deadlines. NextMajor does not automatically sync calendars or send reminders.'
          }
        </p>
      </div>
      <Footer />
      {downloadMessage && (
        <DownloadFeedback key={downloadMessage.sequence} message={downloadMessage.message} />
      )}
      {privateData && (
        <>
          <Dialog
            open={editor !== null}
            onOpenChange={(open) => {
              if (!open) setEditor(null);
            }}
          >
            {editor && (
              <EventEditor
                key={editor.id}
                sessionId={privateData.sessionId}
                account={account}
                eventId={editor.id}
                event={editor.event}
                date={editor.date}
                finalFocus={focusReturn}
                onSaved={(date) => {
                  if (currentEditor.current !== editor) return;
                  if (editor.event && editor.event.date !== date)
                    focusReturn.current = addButton.current;
                  goToSavedDate(date);
                  setEditor(null);
                  setAnnouncement('Event saved.');
                }}
              />
            )}
          </Dialog>
          <Dialog
            open={removing !== null}
            onOpenChange={(open) => {
              if (!open) setRemoving(null);
            }}
          >
            {removing && (
              <EventDelete
                key={removing.event.id}
                sessionId={privateData.sessionId}
                account={account}
                event={removing.event}
                finalFocus={focusReturn}
                onSaved={() => {
                  if (currentRemoving.current !== removing) return;
                  focusReturn.current = addButton.current;
                  setRemoving(null);
                  setAnnouncement('Event removed.');
                }}
              />
            )}
          </Dialog>
          <Dialog
            open={taskEditor !== null}
            onOpenChange={(open) => {
              if (!open) setTaskEditor(null);
            }}
          >
            {taskEditor && (
              <TaskEditor
                key={taskEditor.task.id}
                sessionId={privateData.sessionId}
                account={account}
                taskId={taskEditor.task.id}
                task={taskEditor.task}
                finalFocus={focusReturn}
                onSaved={(task) => {
                  if (currentTaskEditor.current !== taskEditor) return;
                  if (task.completed || !task.dueDate || task.dueDate !== taskEditor.task.dueDate)
                    focusReturn.current = addButton.current;
                  if (!task.completed && task.dueDate) goToSavedDate(task.dueDate);
                  setTaskEditor(null);
                  setAnnouncement('Task saved.');
                }}
              />
            )}
          </Dialog>
        </>
      )}
      <output className="block sr-only">
        {announcement} {`${personalList.length + catalogCount} dates and references`}
        {day ? ` · ${formatDate(day)}` : ''}
      </output>
      <Dialog
        open={detail !== null}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        {detail && (
          <OpportunityDetail
            id={detail}
            finalFocus={focusReturn}
            onCalendar={() => setDetail(null)}
          />
        )}
      </Dialog>
    </div>
  );
}
export function CalendarLoading() {
  return (
    <section aria-busy="true" aria-label={'Loading calendar'}>
      <p>{'Loading calendar…'}</p>
    </section>
  );
}
export function CalendarError() {
  const router = useRouter(),
    boundary = useQueryErrorResetBoundary();
  useEffect(() => boundary.reset(), [boundary]);
  return (
    <section role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">{'Could not load calendar.'}</h1>
      <p>{'Check your connection and try again.'}</p>
      <Button variant="outline" onClick={() => void router.invalidate()}>
        {'Try again'}
      </Button>
    </section>
  );
}
