import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryErrorResetBoundary, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { Route } from '../../routes/calendar';
import { calendarQuery } from './calendar.queries';
import { calendarSearch, type CalendarSearch } from './calendar-source';
import { inMonth, localToday, markers, nextDate, shiftMonth, validDate, formatDate } from './calendar-model';
import { CalendarHeader } from './calendar-header';
import { CalendarCard } from './calendar-card';
import { CalendarGrid, calendarLabel, calendarSelect, calendarTextButton } from './calendar-grid';
import { Button } from '../../components/ui/button';
import { Footer } from '../../components/footer';
import { Input } from '../../components/ui/input';
import { Icon } from '../../components/icon';
import { cn } from '../../lib/utils';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { Dialog } from '../../components/ui/dialog';
import { OpportunityDetail } from '../catalog/catalog-dialogs';

export function CalendarPage() {
  const search = Route.useSearch(), navigate = Route.useNavigate();
  const { lang, motion, q, country, kind, day: routeDay, opportunity } = search;
  const { data } = useSuspenseQuery(calendarQuery(lang));
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const today = mounted ? localToday() : '';
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const [filtersOpen, setFiltersOpen] = useState(false), [choice, setChoice] = useState(country);
  const [detail, setDetail] = useState<string | null>(null), [announcement, setAnnouncement] = useState('');
  const filterButton = useRef<HTMLButtonElement>(null), countrySelect = useRef<HTMLSelectElement>(null), searchInput = useRef<HTMLInputElement>(null);
  const focusReturn = useRef<HTMLElement>(null), agenda = useRef<HTMLDivElement>(null);
  const previous = useRef<Map<string, { x: number; y: number }> | null>(null);
  const emptyPanel = useRef<HTMLDivElement>(null);
  const linked = data.events.filter(event => event.programId === opportunity);
  const next = nextDate(linked, today);
  const day = routeDay || (search.year === undefined && search.month === undefined && opportunity ? next : '');
  const linkedDate = next || (linked[0]?.kind === 'reference' ? `${linked[0].year}-${String(linked[0].months[0]).padStart(2, '0')}-01` : linked[0]?.start) || today;
  const anchor = day || (opportunity ? linkedDate : today);
  const year = day ? Number(day.slice(0, 4)) : search.year ?? Number(anchor.slice(0, 4));
  const month = day ? Number(day.slice(5, 7)) : search.month ?? Number(anchor.slice(5, 7));
  const query = q || (opportunity ? data.opportunities.find(item => item.id === opportunity)?.name || '' : '');
  const term = query.trim().toLocaleLowerCase(lang === 'en' ? 'en-GB' : 'id-ID');
  const filtered = data.events.filter(event => (!country || event.opportunity.countryID === country) && (!term || `${event.opportunity.name} ${event.opportunity.provider} ${event.title} ${event.note}`.toLocaleLowerCase(lang === 'en' ? 'en-GB' : 'id-ID').includes(term)));
  const visible = filtered.filter(event => inMonth(event, year, month));
  const exact = visible.filter(event => event.kind === 'official');
  const list = [...(day ? markers(exact, day) : exact).sort((a, b) => a.start.localeCompare(b.start)), ...visible.filter(event => event.kind === 'reference')];
  const upcoming = nextDate(filtered, today);
  const years = [...new Set([2026, 2027, Number(today.slice(0, 4)) - 1, Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1, Number(today.slice(0, 4)) + 2, year, ...data.events.flatMap(event => [event.year, Number(event.end.slice(0, 4)) || event.year])])].filter(value => value >= 1900 && value <= 2200).sort((a, b) => a - b);
  const remember = () => {
    previous.current = new Map(Array.from(agenda.current?.querySelectorAll<HTMLElement>('[data-calendar-event]') || []).map(element => {
      const rect = element.getBoundingClientRect(); return [element.dataset.calendarEvent!, { x: rect.x + scrollX, y: rect.y + scrollY }];
    }));
  };
  useLayoutEffect(() => {
    if (!today) return;
    const animations: Animation[] = [];
    const options = { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' };
    if (previous.current && motion !== 'off' && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      for (const element of agenda.current?.querySelectorAll<HTMLElement>('[data-calendar-event]') || []) {
        const rect = element.getBoundingClientRect(), old = previous.current.get(element.dataset.calendarEvent!);
        if (rect.bottom < 0 || rect.top > innerHeight + 120) continue;
        if (!old) animations.push(element.animate([{ opacity: .65, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], options));
        else {
          const x = old.x - (rect.x + scrollX), y = old.y - (rect.y + scrollY);
          if (Math.abs(x) + Math.abs(y) > 3 && Math.abs(y) < innerHeight) animations.push(element.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], options));
        }
      }
      if (previous.current.size && !list.length && emptyPanel.current) animations.push(emptyPanel.current.animate([{ opacity: .65, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], options));
    }
    remember();
    return () => animations.forEach(animation => animation.cancel());
  }, [data, q, country, kind, day, year, month, filtersOpen, motion, today]);
  const update = async (changes: Partial<CalendarSearch>) => {
    remember();
    await navigate({ search: { ...search, year, month, q: query, day, ...changes }, replace: true, resetScroll: false });
  };
  const changeMonth = (year: number, month: number) => void update({ ...shiftMonth(year, month, 0), day: '' });
  const selectDay = (date: string) => {
    if (date && !validDate(date)) return;
    void update({ day: date, ...(date ? { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) } : {}) });
  };
  const goUpcoming = () => { if (upcoming) selectDay(upcoming); };
  const reset = () => void update({ ...calendarSearch.parse({}), year, month }).then(() => searchInput.current?.focus());
  if (!today) return <CalendarLoading/>;
  return <div>
    <CalendarHeader language={lang} count={data.events.filter(event => event.kind === 'official' && event.end >= today).length}/>
    <section className="mb-[22px] min-w-0" aria-label={t('Filter kalender','Calendar filters')}>
      <div className="calendar-search-line grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"><div className="min-w-0"><label htmlFor="calendarSearch" className={calendarLabel}>{t('Cari di kalender','Search the calendar')}</label><div className="flex min-h-12 min-w-0 items-center gap-[9px] rounded-xl border border-[#a09184] bg-card bg-[linear-gradient(110deg,#ffffffb3,transparent)] px-3 shadow-control focus-within:outline-3 focus-within:outline-[#2768ad] focus-within:outline-offset-3 [&>.icon]:text-muted-foreground"><Icon name="search"/><Input ref={searchInput} id="calendarSearch" type="search" autoComplete="off" maxLength={200} value={query} placeholder={t('Peluang, tugas, atau acara','Opportunities, tasks, or events')} onChange={event => void update({ q: event.target.value, opportunity: '' })}/></div></div><Button ref={filterButton} variant="outline" className="h-12 gap-[7px] py-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=540px)]:[&_svg]:size-[18px]" aria-expanded={filtersOpen} aria-controls="calendarFilterPanel" onClick={() => { remember(); setChoice(country); setFiltersOpen(!filtersOpen); }}><Icon name="filter"/>{t('Filter','Filters')}{country && <span aria-hidden="true" className="rounded-[5px] bg-muted px-[6px] text-[12px]">1</span>}</Button></div>
      {filtersOpen && <form id="calendarFilterPanel" aria-label={t('Pilihan filter kalender','Calendar filter choices')} className="motion-element mt-[14px] grid grid-cols-[minmax(0,1fr)_auto] items-end gap-[14px] rounded-2xl border border-white/[.94] bg-card bg-[linear-gradient(110deg,#ffffffb3,transparent)] p-4 shadow-control backdrop-blur-[12px] backdrop-saturate-[104%] motion-safe:animate-calendar-filter [@media(width<=760px)]:grid-cols-1 [@media(width<=540px)]:gap-[13px] [@media(width<=540px)]:p-[14px]" onSubmit={event => { event.preventDefault(); remember(); setFiltersOpen(false); void update({ country: choice }).then(() => { filterButton.current?.focus(); setAnnouncement(t('Filter diterapkan.','Filters applied.')); }); }}><div className="min-w-0"><label className={calendarLabel} htmlFor="calendarCountry">{t('Negara tujuan','Destination')}</label><select ref={countrySelect} id="calendarCountry" className={cn(calendarSelect, 'min-h-[46px] py-[11px]')} value={choice} onChange={event => setChoice(event.target.value)}><option value="">{t('Semua negara','All destinations')}</option>{[...data.countries].sort((a, b) => a.name.localeCompare(b.name, lang === 'en' ? 'en-GB' : 'id-ID')).map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</select></div><div className="flex flex-wrap items-center justify-end gap-2"><Button type="button" variant="ghost" onClick={() => { setChoice(''); countrySelect.current?.focus(); }}>{t('Reset pilihan','Reset choices')}</Button><Button type="submit">{t('Terapkan filter','Apply filters')}</Button></div></form>}
      <div className="mt-[14px] flex flex-wrap items-center justify-between gap-x-3 gap-y-2"><ToggleGroup aria-label={t('Sumber tanggal','Date sources')} value={[kind]} onValueChange={values => { if (values[0] === 'all' || values[0] === 'official') void update({ kind: values[0], day: '' }); }}><ToggleGroupItem value="all">{t('Semua','All')}</ToggleGroupItem><ToggleGroupItem value="official">{t('Resmi','Official')}</ToggleGroupItem></ToggleGroup>{(query || country) && <button className={calendarTextButton} onClick={reset}>{t('Hapus filter','Clear filters')}</button>}</div>
      {country && <div className="mt-3 flex flex-wrap gap-2" aria-label={t('Filter aktif','Applied filters')}><button className="flex min-h-11 items-center gap-3 rounded-lg border border-[#cbbbad] bg-muted px-3 py-2 text-[14px] text-[#594638] hover:bg-[#e8ddd1] [&_.icon]:size-4" aria-label={t('Hapus filter ','Remove filter ') + (data.countries.find(value => value.id === country)?.name || country)} onClick={() => void update({ country: '' }).then(() => filterButton.current?.focus())}>{data.countries.find(value => value.id === country)?.name || country}<Icon name="close"/></button></div>}
    </section>
    <CalendarGrid language={lang} year={year} month={month} today={today} selectedDate={day} events={exact} years={years} upcoming={upcoming} onMonth={changeMonth} onDay={selectDay} onToday={() => { const [year, month] = today.split('-').map(Number); changeMonth(year!, month!); }} onUpcoming={goUpcoming}/>
    {day && <div className="my-5 flex flex-wrap items-center justify-between gap-x-[18px] gap-y-3 rounded-xl border border-[#d4dfd2] bg-[#edf4e9] px-5 py-[18px] [@media(width<=600px)]:p-[17px]"><div className="grid min-w-0 gap-1"><strong className="text-[18px]">{formatDate(day, lang)}</strong><span className="text-[14px] text-muted-foreground">{t('Jadwal untuk hari pilihanmu','Dates for your selected day')}</span></div><button className={calendarTextButton} onClick={() => void update({ day: '' }).then(() => document.getElementById('calendarMonthTitle')?.focus({ preventScroll: true }))}>{t('Lihat sebulan','Show full month')}</button></div>}
    <section className="mt-[26px] min-w-0" aria-labelledby="calendarAgendaTitle"><div className="mt-7 mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 id="calendarAgendaTitle" className="mb-[6px] text-[22px] leading-[1.25] font-bold tracking-[-.025em] [@media(width<=540px)]:text-[20px]">{t('Jadwal resmi dan referensi','Official dates and references')}</h2><p className="text-[14px] leading-[1.6] text-muted-foreground">{day ? t('Tanggal resmi untuk hari pilihanmu dan referensi untuk bulan yang sama.','Official dates for your selected day and references for the same month.') : t('Lihat jadwal bulan ini. Referensi arsip mencatat bulan perkiraan.','See this month’s schedules. Archived references show approximate months.')}</p></div></div>
      <div ref={agenda} className="calendar-agenda-grid grid grid-cols-2 gap-4 [@media(760px<width<=1100px)]:grid-cols-1 [@media(width<=600px)]:grid-cols-1">{list.length ? list.map(event => <CalendarCard key={event.id} event={event} language={lang} today={today} onDetail={action => { focusReturn.current = action.currentTarget; setDetail(event.programId); }}/>) : <div ref={emptyPanel} className="col-span-full rounded-[14px] border border-dashed border-[#cbd6c7] bg-[#f5f8f1] p-6 text-muted-foreground [@media(width<=600px)]:px-[18px] [@media(width<=600px)]:py-5"><h3 className="mb-2 text-[18px] leading-[1.4] font-bold text-[#2c4836]">{t('Belum ada jadwal atau referensi di pilihan ini.','No official dates or references for this selection.')}</h3><p className="mb-[14px] max-w-[650px] text-[14px] leading-[1.65]">{t('Coba bulan atau sumber lain.','Try another month or source.')}</p>{(query || country || kind !== 'all') ? <Button variant="outline" onClick={reset}>{t('Reset filter','Reset filters')}</Button> : upcoming ? <Button variant="outline" onClick={goUpcoming}>{t('Ke tanggal terdekat','Go to the next date')}</Button> : null}</div>}</div>
    </section>
    <Footer language={lang}/>
    <p role="status" className="sr-only">{announcement} {lang === 'en' ? `${list.length} dates and references` : `${list.length} jadwal dan referensi`}{day ? ` · ${formatDate(day, lang)}` : ''}</p>
    <Dialog open={detail !== null} onOpenChange={open => { if (!open) setDetail(null); }}>{detail && <OpportunityDetail id={detail} language={lang} finalFocus={focusReturn} onCalendar={() => setDetail(null)}/>}</Dialog>
  </div>;
}
export function CalendarLoading() {
  const { lang } = Route.useSearch();
  return <section aria-busy="true" aria-label={lang === 'en' ? 'Loading calendar' : 'Memuat kalender'}><p>{lang === 'en' ? 'Loading calendar…' : 'Memuat kalender…'}</p></section>;
}
export function CalendarError() {
  const { lang } = Route.useSearch();
  const router = useRouter(), boundary = useQueryErrorResetBoundary();
  useEffect(() => boundary.reset(), [boundary]);
  return <section role="alert" className="flex flex-col items-start gap-4"><h1 className="text-2xl font-bold">{lang === 'en' ? 'Could not load calendar.' : 'Kalender tidak dapat dimuat.'}</h1><p>{lang === 'en' ? 'Check your connection and try again.' : 'Periksa koneksi lalu coba lagi.'}</p><Button variant="outline" onClick={() => void router.invalidate()}>{lang === 'en' ? 'Try again' : 'Coba lagi'}</Button></section>;
}
