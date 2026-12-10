import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useSuspenseQuery, useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { Route } from '../../routes/explore';
import { catalogQuery } from './catalog.queries';
import { catalogSearch, type CatalogSearch } from './source';
import { CatalogHeader } from './catalog-header';
import { CatalogCard } from './catalog-card';
import { CatalogModal, OpportunityDetail, ComparisonDetail } from './catalog-dialogs';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { Dialog } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { Input } from '../../components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { LoginDialog } from '../auth/login-dialog';
import { useStudent } from '../auth/auth-provider';
import { goalsQuery } from '../goals/goals.queries';
import { emptyProfile, preferenceReasons } from '../goals/goals';

const countryArtwork = Object.fromEntries(Object.keys(import.meta.glob('/assets/countries/*')).map(path => [path.split('/').pop()!.split('.')[0], path]));
const labelClass = 'mb-[7px] block text-[14px] font-[650]';
const selectClass = 'h-[48.8px] min-h-[46px] w-full min-w-0 max-w-full rounded-xl border border-[#a09184] bg-white px-3 py-[11px] text-[16px] leading-[1.55]';

export function CatalogPage() {
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const search = Route.useSearch();
  const { lang, motion, q, country, degree, type, sort, page } = search;
  const filters = { q, country, degree, type, sort, page };
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(catalogQuery(lang, filters, sessionId));
  const t = (id: string, en: string) => lang === 'en' ? en : id;
  const [query, setQuery] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [choices, setChoices] = useState<Pick<CatalogSearch, 'country' | 'degree' | 'sort'>>({ country, degree, sort });
  const countrySelect = useRef<HTMLSelectElement>(null);
  const changeChoice = (key: 'country' | 'degree' | 'sort', value: string) => setChoices(catalogSearch.parse({ ...choices, [key]: value }));
  const [detailID, setDetailID] = useState<string | null>(null);
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const [comparing, setComparing] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [limitMessage, setLimitMessage] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => { setLimitMessage(''); setToastMessage(''); }, 4200);
    return () => clearTimeout(timeout);
  }, [limitMessage, toastMessage]);
  const [scrolled, setScrolled] = useState(false);
  const grid = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const focusReturn = useRef<HTMLElement>(null);
  const previous = useRef(new Map<string, { x: number; y: number }>());
  const countText = lang === 'en' ? `${data.total} ${data.total === 1 ? 'opportunity' : 'opportunities'}` : `${data.total} peluang`;
  useEffect(() => setQuery(q), [q]);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY >= 360);
    update(); window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useLayoutEffect(() => {
    const current = new Map<string, { x: number; y: number }>();
    const animations: Animation[] = [];
    for (const card of grid.current?.querySelectorAll<HTMLElement>('[data-opportunity]') || []) {
      const rect = card.getBoundingClientRect();
      const position = { x: rect.x + window.scrollX, y: rect.y + window.scrollY };
      const old = previous.current.get(card.dataset.opportunity!);
      current.set(card.dataset.opportunity!, position);
      if (!old || motion === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches || rect.bottom < 0 || rect.top > innerHeight + 120) continue;
      const x = old.x - position.x, y = old.y - position.y;
      if (Math.abs(x) + Math.abs(y) > 3 && Math.abs(y) < innerHeight) animations.push(card.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.75,.25,1)' }));
    }
    previous.current = current;
    return () => animations.forEach(animation => animation.cancel());
  }, [data, filtersOpen, motion]);
  const rememberRows = () => {
    previous.current = new Map(Array.from(grid.current?.querySelectorAll<HTMLElement>('[data-opportunity]') || []).map(card => {
      const rect = card.getBoundingClientRect();
      return [card.dataset.opportunity!, { x: rect.x + window.scrollX, y: rect.y + window.scrollY }];
    }));
  };
  const update = async (changes: Partial<CatalogSearch>) => {
    const focused = document.activeElement;
    rememberRows();
    await navigate({ search: { ...search, ...changes }, replace: true, resetScroll: false });
    // The pending screen hides the controls; restore focus only if the user has not moved it.
    if (focused instanceof HTMLElement && focused.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
  };
  const reset = async () => { setQuery(''); await update(catalogSearch.parse({})); searchInput.current?.focus(); };
  const applied = [country && { key: 'country' as const, label: data.countries.find(c => c.id === country)?.name || country }, degree && { key: 'degree' as const, label: lang === 'en' ? ({ S1: 'Bachelor’s', S2: 'Master’s', S3: 'PhD' }[degree]) : degree }].filter(item => !!item);
  const compare = (id: string) => {
    if (!comparing.includes(id) && comparing.length === 3) { setLimitMessage(t('Pilih maksimal 3 peluang agar perbandingan tetap jelas.','Choose up to 3 opportunities to keep the comparison clear.')); return; }
    const next = comparing.includes(id) ? comparing.filter(value => value !== id) : [...comparing, id];
    setComparing(next); setLimitMessage('');
    setAnnouncement(t(`${next.length} peluang dipilih untuk dibandingkan`, `${next.length} opportunities selected for comparison`));
  };
  return <div>
    <CatalogHeader language={lang} scholarships={data.scholarships} universities={data.universities} destinations={data.countries.length} onDestinations={() => { focusReturn.current = document.activeElement as HTMLElement; setDestinationsOpen(true); }}/>
    <section className="mb-[18px]" aria-label={t('Pencarian dan filter','Search and filters')}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <div><label htmlFor="search" className={labelClass}>{t('Cari peluang','Search opportunities')}</label><div className="flex h-12 min-w-0 items-center gap-[10px] rounded-xl border border-[#a09184] bg-card bg-[linear-gradient(110deg,#ffffffb3,#ffffff00)] px-3 shadow-control [&>svg]:text-muted-foreground focus-within:outline-3 focus-within:outline-ring focus-within:outline-offset-2"><Icon name="search"/><Input ref={searchInput} id="search" name="q" type="search" autoComplete="off" maxLength={250} value={query} onChange={event => { setQuery(event.target.value); void update({ q: event.target.value, page: 1 }); }} placeholder={t('Nama beasiswa, kampus, atau negara','Scholarship, university, or destination')} /></div></div>
        <Button ref={filterButton} variant="outline" aria-expanded={filtersOpen} aria-controls="catalogFilterForm" onClick={() => { rememberRows(); setChoices({ country, degree, sort }); setFiltersOpen(!filtersOpen); }} className="h-12 py-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=540px)]:[&_svg]:size-[18px]"><Icon name="filter"/>{t('Filter','Filters')}{applied.length > 0 && <span aria-hidden="true" className="rounded-[5px] bg-muted px-[6px] text-[12px] [@media(width<=360px)]:hidden">{applied.length}</span>}</Button>
      </div>
      {filtersOpen && <form id="catalogFilterForm" key={[country, degree, sort].join('|')} aria-label={t('Filter peluang','Opportunity filters')} className="motion-element mt-[14px] grid grid-cols-[repeat(3,minmax(0,1fr))_auto] items-end gap-[14px] rounded-2xl border border-white/[.94] bg-card bg-[linear-gradient(110deg,#ffffffb3,transparent)] p-4 shadow-control backdrop-blur-[12px] backdrop-saturate-[104%] motion-safe:animate-reveal [@media(width<=1120px)]:grid-cols-3 [@media(width<=760px)]:grid-cols-1 [@media(width<=540px)]:gap-[13px] [@media(width<=540px)]:p-[14px]" onSubmit={event => {
        event.preventDefault();
        setFiltersOpen(false); void update({ country: choices.country, degree: choices.degree, sort: choices.sort, page: 1 }).then(() => { filterButton.current?.focus(); setAnnouncement(t('Filter diterapkan.','Filters applied.')); setToastMessage(t('Filter diterapkan.','Filters applied.')); setLimitMessage(''); });
      }}>
        <div className="min-w-0"><label className={labelClass} htmlFor="countryFilter">{t('Negara tujuan','Destination')}</label><select id="countryFilter" ref={countrySelect} name="country" value={choices.country} onChange={event => changeChoice('country', event.target.value)} className={selectClass}><option value="">{t('Semua negara','All destinations')}</option>{[...data.countries].sort((a,b) => a.name.localeCompare(b.name, lang === 'en' ? 'en-GB' : 'id-ID')).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="min-w-0"><label className={labelClass} htmlFor="degreeFilter">{t('Jenjang studi','Degree level')}</label><select id="degreeFilter" name="degree" value={choices.degree} onChange={event => changeChoice('degree', event.target.value)} className={selectClass}><option value="">{t('Semua jenjang','All degree levels')}</option><option value="S1">{t('S1','Bachelor’s')}</option><option value="S2">{t('S2','Master’s')}</option><option value="S3">{t('S3','PhD')}</option></select></div>
        <div className="min-w-0"><label className={labelClass} htmlFor="sortFilter">{t('Urutkan hasil','Sort results')}</label><select id="sortFilter" name="sort" value={choices.sort} onChange={event => changeChoice('sort', event.target.value)} className={selectClass}><option value="recommended">{t('Sesuai preferensi','Your preferences first')}</option><option value="qs">{t('Peringkat QS','QS rank')}</option><option value="the">{t('Peringkat THE','THE rank')}</option><option value="name">{t('Nama A–Z','Name A–Z')}</option></select></div>
        <div className="flex items-center justify-end gap-2 [@media(width<=1120px)]:col-span-full [@media(width<=540px)]:flex-wrap [@media(width<=540px)]:[&>button]:flex-[1_1_100px] [@media(width>540px)]:[&>button]:whitespace-nowrap"><Button type="button" variant="ghost" className="px-[10px] py-[10px]" onClick={() => { setChoices({ country: '', degree: '', sort: 'recommended' }); countrySelect.current?.focus(); }}>{t('Reset pilihan','Reset choices')}</Button><Button type="submit">{t('Terapkan filter','Apply filters')}</Button></div>
      </form>}
      {applied.length > 0 && <div aria-label={t('Filter aktif','Applied filters')} className="mt-3 flex flex-wrap items-center gap-2">{applied.map(item => <button key={item.key} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[#cbbbad] bg-muted px-3 py-2 text-[14px] text-[#594638] hover:bg-[#e8ddd1] [&_.icon]:size-4" aria-label={t('Hapus filter ','Remove filter ') + item.label} onClick={() => void update({ [item.key]: '', page: 1 }).then(() => { filterButton.current?.focus(); setAnnouncement(t('Filter diperbarui.','Filters updated.')); })}>{item.label}<Icon name="close"/></button>)}<Button variant="ghost" onClick={() => void reset()} className="px-0 font-[650] text-[#9a3717]">{t('Hapus semua','Clear all')}</Button></div>}
    </section>
    <div className="my-[18px] flex items-center justify-between gap-3 [@media(width<=540px)]:flex-col [@media(width<=540px)]:items-stretch [@media(width<=540px)]:gap-3">
      <ToggleGroup aria-label={t('Jenis peluang','Opportunity type')} value={[type]} onValueChange={values => { const value = values[0]; if (value === 'all' || value === 'scholarship' || value === 'university') void update({ type: value, page: 1 }); }}><ToggleGroupItem value="all">{t('Semua','All')}</ToggleGroupItem><ToggleGroupItem value="scholarship">{t('Beasiswa','Scholarship')}</ToggleGroupItem><ToggleGroupItem value="university">{t('Kampus','University')}</ToggleGroupItem></ToggleGroup>
      <span role="status" className="text-[13px] text-muted-foreground">{countText}</span>
    </div>
    <section ref={grid} tabIndex={-1} className="catalog-grid grid grid-cols-3 gap-4 outline-none max-[1100px]:grid-cols-2 max-[760px]:grid-cols-1" aria-label={t('Peluang studi','Study opportunities')}>
      {data.items.length ? data.items.map(opportunity => <CatalogCard key={opportunity.id} opportunity={opportunity} language={lang} reasons={preferenceReasons(opportunity, goals.data?.profile ?? emptyProfile, lang)} compared={comparing.includes(opportunity.id)} onCompare={() => compare(opportunity.id)} onDetail={event => { focusReturn.current = event.currentTarget; setDetailID(opportunity.id); }}/>) : <div className="col-span-full rounded-[14px] border border-dashed border-[#d2c3b6] bg-[#fcfaf7] px-6 py-8 text-center"><img src="/assets/discovery/majo-rest.svg" alt="" width="100" height="92" className="mx-auto mb-3 w-[100px]"/><h2 className="mb-[10px] text-[22px] leading-[1.25] font-bold tracking-[-.025em]">{t('Belum ada pilihan di filter ini.','No opportunities match these filters.')}</h2><p className="mx-auto mb-[18px] max-w-[500px] text-muted-foreground">{t('Coba negara atau jenjang lain. Kamu juga bisa mencari dengan nama program yang lebih singkat.','Try another destination or degree level. You can also search with a shorter program name.')}</p><Button variant="outline" onClick={() => void reset()}>{t('Reset filter','Reset filters')}</Button></div>}
    </section>
    {data.pages > 1 && <nav aria-label={t('Halaman katalog','Catalog pages')} className="mt-5 flex flex-wrap items-center justify-center gap-4">{[-1, 0, 1].map(direction => direction === 0 ? <span key="count" className="text-[14px] text-muted-foreground">{t(`Menampilkan ${(data.page - 1) * 12 + 1}–${Math.min(data.page * 12, data.total)} dari ${data.total} peluang`,`Showing ${(data.page - 1) * 12 + 1}–${Math.min(data.page * 12, data.total)} of ${data.total} opportunities`)}</span> : <Button key={direction} variant="outline" className="disabled:opacity-55" disabled={direction < 0 ? data.page === 1 : data.page === data.pages} onClick={() => void update({ page: data.page + direction }).then(() => { grid.current?.scrollIntoView({ block: 'start', behavior: 'instant' }); grid.current?.focus({ preventScroll: true }); })}>{direction < 0 ? t('Sebelumnya','Previous') : t('Berikutnya','Next')}</Button>)}</nav>}
    <div className="mt-6 flex flex-wrap items-center gap-[9px] rounded-[11px] border border-[#e0d1c0] bg-[#f4eee7] px-[18px] py-4 text-[14px] text-[#594638] [@media(width<=540px)]:px-4 [@media(width<=540px)]:py-[14px] [&>.icon]:size-[18px]"><Icon name="plus"/><span>{t('Belum menemukan pilihanmu?','Can’t find your opportunity?')}</span>{sessionId ? <button aria-disabled="true" title={t('Peluang pribadi belum tersedia di pratinjau ini.','Private Opportunities are not available in this preview.')} className="min-h-11 py-2 font-[650] text-[#9a3717] [@media(width<=540px)]:ml-[26px]">{t('Tambahkan sendiri ke Rencanaku','Add it to My plans')}</button> : <LoginDialog trigger={<button className="min-h-11 py-2 font-[650] text-[#9a3717] [@media(width<=540px)]:ml-[26px]"/>}>{t('Tambahkan sendiri ke Rencanaku','Add it to My plans')}</LoginDialog>}</div>
    <p className="mt-5 text-[13px] text-muted-foreground">{t('Peringkat bukan ukuran kelayakan atau peluang diterima.','Rankings do not determine eligibility or admission chances.')} <a className="text-[#9a3717] underline underline-offset-[3px]" href="https://www.topuniversities.com/world-university-rankings" target="_blank" rel="noopener noreferrer">QS World University Rankings 2027</a> · <a className="text-[#9a3717] underline underline-offset-[3px]" href="https://www.timeshighereducation.com/world-university-rankings/2027/world-ranking" target="_blank" rel="noopener noreferrer">Times Higher Education World University Rankings 2027</a></p>
    <footer className="mt-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-[18px] border border-border bg-[#fffdfb] px-[22px] py-[18px] text-[13px] text-muted-foreground [@media(width<=760px)]:grid-cols-1 [@media(width<=760px)]:gap-[10px] [@media(width<=760px)]:p-4"><div className="flex min-w-0 items-center justify-between gap-3"><div className="grid min-w-0 gap-1"><strong className="text-[18px] text-foreground">Next<em className="not-italic text-[#e75310]">Major</em></strong><p>{t('Langkah berikutnya dimulai di sini.','Your next chapter starts here.')}</p></div><Button variant="outline" aria-disabled="true" className="hidden [@media(width<=760px)]:inline-flex"><Icon name="help"/>{t('Panduan','Guide')}</Button></div><p className="flex items-center gap-2 [@media(width<=760px)]:border-t [@media(width<=760px)]:border-border [@media(width<=760px)]:pt-[10px] [@media(width<=760px)]:pr-9 [&>.icon]:size-4 [&>.icon]:text-[#9a3717]"><Icon name="external"/>{t('Pendaftaran dilakukan di portal resmi.','Applications are submitted through official portals.')}</p></footer>
    {comparing.length > 0 && <aside aria-label={t('Pilihan perbandingan','Comparison selection')} className="fixed bottom-5 left-[calc(var(--rail)+(100%-var(--rail))/2)] z-30 flex w-[min(760px,calc(100%-var(--rail)-40px))] -translate-x-1/2 items-center justify-between gap-4 rounded-[13px] border border-white/[.94] bg-white/[.94] bg-[linear-gradient(140deg,#ffffff99,transparent_70%)] px-[18px] py-[14px] shadow-[0_14px_38px_#31353c1f,0_2px_6px_#31353c0a,inset_0_1px_0_#fff] backdrop-blur-[20px] backdrop-saturate-[108%] [@media(width<=760px)]:bottom-[calc(98px+env(safe-area-inset-bottom,0px))] [@media(width<=760px)]:left-1/2 [@media(width<=760px)]:w-[calc(100%-28px)] [@media(width<=540px)]:items-start [@media(width<=540px)]:gap-[10px] [@media(width<=540px)]:p-3 [@media(width<=480px)]:grid [@media(width<=480px)]:grid-cols-1 [@media(width<=480px)]:gap-2"><div><strong className="text-[15px] [@media(width<=540px)]:text-[14px]">{t(`${comparing.length} pilihan untuk dibandingkan`,`${comparing.length} ${comparing.length === 1 ? 'option' : 'options'} selected`)}</strong><p className="text-[13px] text-muted-foreground">{comparing.length < 2 ? t('Pilih satu lagi untuk mulai membandingkan.','Choose one more to compare.') : t('Periksa biaya, jenjang, dan persyaratan.','Review funding, degrees, and requirements.')}</p></div><div className="flex shrink-0 items-center gap-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=480px)]:justify-end"><Button disabled={comparing.length < 2} onClick={event => { focusReturn.current = event.currentTarget; setComparisonOpen(true); }} className="whitespace-nowrap disabled:opacity-55 [@media(width<=540px)]:px-[10px] [@media(width<=540px)]:py-[10px] [@media(width<=540px)]:text-[13px]"><Icon name="compare"/>{t('Bandingkan','Compare')}{comparing.length >= 2 ? ` (${comparing.length})` : ''}</Button><Button variant="outline" size="icon" aria-label={t('Bersihkan pilihan perbandingan','Clear comparison selection')} onClick={() => { setComparing([]); setLimitMessage(''); setAnnouncement(t('Pilihan perbandingan dibersihkan.','Comparison selection cleared.')); searchInput.current?.focus(); }} className="rounded-[9px] bg-muted bg-none shadow-none"><Icon name="close"/></Button></div></aside>}
    {scrolled && !comparing.length && <Button variant="outline" size="icon" aria-label={t('Kembali ke atas','Back to top')} onClick={() => { window.scrollTo({ top: 0, behavior: motion === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }); searchInput.current?.focus({ preventScroll: true }); }} className="fixed right-[18px] bottom-5 z-30 rounded-full [@media(width<=760px)]:right-[18px] [@media(width<=760px)]:bottom-[calc(102px+env(safe-area-inset-bottom,0px))]"><Icon name="up"/></Button>}
    {(limitMessage || toastMessage) && <div role={limitMessage ? 'alert' : undefined} aria-live="polite" className="pointer-events-none fixed right-6 bottom-6 z-40 max-w-[calc(100%-32px)] [@media(width<=760px)]:right-[14px] [@media(width<=760px)]:bottom-[calc(98px+env(safe-area-inset-bottom,0px))]"><p className="flex max-w-[420px] items-center gap-[10px] rounded-[10px] border border-[#506274] bg-foreground px-[17px] py-[14px] text-[14px] text-white shadow-[0_8px_24px_#20344625] [&>.icon]:size-[19px]"><Icon name="check"/><span>{limitMessage || toastMessage}</span></p></div>}
    <div aria-live="polite" aria-atomic="true" className="sr-only">{announcement}</div>
    <Dialog open={detailID !== null} onOpenChange={open => { if (!open) setDetailID(null); }}>{detailID && <OpportunityDetail id={detailID} language={lang} finalFocus={focusReturn}/>}</Dialog>
    <Dialog open={comparisonOpen} onOpenChange={setComparisonOpen}>{comparisonOpen && <ComparisonDetail ids={comparing} language={lang} finalFocus={focusReturn}/>}</Dialog>
    <Dialog open={destinationsOpen} onOpenChange={setDestinationsOpen}>{destinationsOpen && <CatalogModal wide language={lang} finalFocus={focusReturn} title={t('Satu dunia, banyak kemungkinan.','One world, many possibilities.')} description={t('Mulai dari tempat yang membuatmu penasaran.','Start with a destination you’re curious about.')}><div className="grid grid-cols-3 gap-[14px] [@media(width<=760px)]:grid-cols-2 [@media(width<=540px)]:gap-3 [@media(width<=360px)]:grid-cols-1">{data.countries.map(c => <button key={c.id} className="min-w-0 overflow-hidden rounded-[18px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] text-left shadow-card hover:border-[#789780]" onClick={() => { setDestinationsOpen(false); void update({ country: c.id, page: 1 }).then(() => { window.scrollTo({ top: 0, behavior: 'instant' }); document.getElementById('main')?.focus({ preventScroll: true }); }); }}><img src={countryArtwork[c.id] || '/assets/countries/global.svg'} alt={c.alt} width="600" height="400" loading="lazy" className="aspect-[16/9] w-full object-cover"/><div className="flex items-center justify-between gap-2 px-4 py-[14px]"><div className="min-w-0"><h3 className="text-[16px] leading-[1.25] font-bold tracking-[-.015em] [@media(width<=540px)]:text-[15px]">{c.name}</h3><p className="mt-1 text-[13px] text-muted-foreground">{t(`${c.count} peluang untuk dijelajahi`,`${c.count} ${c.count === 1 ? 'opportunity' : 'opportunities'} to explore`)}</p></div><span className="text-[#5d5149] [&>.icon]:size-[18px] [@media(width<=540px)]:hidden"><Icon name="compass"/></span></div></button>)}</div></CatalogModal>}</Dialog>
  </div>;
}
export function CatalogLoading() {
  const { lang } = Route.useSearch();
  return <section aria-busy="true" aria-label={lang === 'en' ? 'Loading opportunities' : 'Memuat peluang'}><p>{lang === 'en' ? 'Loading opportunities…' : 'Memuat peluang…'}</p><Skeleton className="h-[394px] w-full max-w-[371px]" /></section>;
}
export function CatalogError() {
  const { lang } = Route.useSearch();
  const router = useRouter();
  const boundary = useQueryErrorResetBoundary();
  useEffect(() => boundary.reset(), [boundary]);
  return <section role="alert" className="flex flex-col items-start gap-4"><h1 className="text-2xl font-bold">{lang === 'en' ? 'Could not load opportunities.' : 'Peluang tidak dapat dimuat.'}</h1><p>{lang === 'en' ? 'Check your connection and try again.' : 'Periksa koneksi lalu coba lagi.'}</p><Button variant="outline" onClick={() => void router.invalidate()}>{lang === 'en' ? 'Try again' : 'Coba lagi'}</Button></section>;
}
