import { useMotion } from '../../lib/motion';
import { BackToTop } from '../../components/back-to-top';
import { Empty } from '../../components/ui/empty';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { Route } from '../../routes/explore';
import { animateListMove } from '../../lib/list-motion';
import { applicationCountries } from './eligibility';
import { noDepartureLabel } from './departure';
import { discover, studyFilters } from './discovery';
import { regions } from './study';
import countries from '../../../assets/countries.json';
import { countryNames } from './country-names';
import { catalogSearch, studySearch, type CatalogSearch } from './source';
import { CatalogHeader } from './catalog-header';
import { CountriesDialog } from './countries-dialog';
import { CatalogCard } from './catalog-card';
import { OpportunityDetail, ComparisonDetail } from './catalog-dialogs';
import { Button } from '../../components/ui/button';
import { Skeleton } from '../../components/ui/skeleton';
import { Dialog } from '../../components/ui/dialog';
import { Icon } from '../../components/icon';
import { Footer } from '../../components/footer';
import { Input } from '../../components/ui/input';
import {
  ToastProvider,
  ToastPortal,
  ToastViewport,
  Toast,
  ToastTitle,
  useToastManager,
} from '../../components/ui/toast';
import { Field } from '../../components/ui/field';
import { DestinationPicker, InfoTip } from './filter-controls';
import { MultiSelectPicker, SelectPicker } from '../../components/select-picker';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group';
import { LoginDialog } from '../auth/login-dialog';
import { useStudent } from '../auth/auth-provider';
import { goalsQuery } from '../goals/goals.queries';
import { degreeName, emptyProfile, preferenceReasons } from '../goals/goals';
import { PrivateOpportunityDialog } from '../private-opportunities/private-opportunity-dialog';

const labelClass = 'mb-[7px] block text-[14px] font-[650]';
const filterGrid =
  'grid grid-cols-4 items-end gap-x-[14px] gap-y-4 [@media(width<=1100px)]:grid-cols-2 [@media(width<=540px)]:grid-cols-1';

// Removing an applied chip also clears it from an open draft, keeping other pending edits.
function removeFromDraft<
  T extends Pick<
    CatalogSearch,
    'country' | 'moreCountries' | 'applyFrom' | 'subject' | 'teachingLanguage'
  >,
>(draft: T, item: { key: string; remove: object }): T {
  if (item.key === 'applyFrom' && draft.applyFrom.length) return draft;
  for (const key of ['applyFrom', 'subject', 'teachingLanguage'] as const) {
    if (item.key.startsWith(key + '-'))
      return {
        ...draft,
        [key]: draft[key].filter((value) => value !== item.key.slice(key.length + 1)),
      };
  }
  if (!item.key.startsWith('country-')) return { ...draft, ...item.remove };
  const [country = '', ...moreCountries] = [draft.country, ...draft.moreCountries].filter(
    (id) => id && id !== item.key.slice(8),
  );
  return { ...draft, country, moreCountries };
}

export function CatalogPage() {
  const { sessionId } = useStudent();
  const goals = useQuery({ ...goalsQuery(sessionId ?? ''), enabled: Boolean(sessionId) });
  const search = Route.useSearch();
  const motion = useMotion();
  const { q, country, degree, type, sort, page, likely, detail } = search;
  const study = studySearch.parse(search);
  const filters = { q, country, degree, type, sort, page, likely, ...study };
  const studyKeys = Object.keys(studyFilters) as (keyof typeof studyFilters)[];
  const navigate = Route.useNavigate();
  const data = discover(filters, goals.data?.profile);
  const destinations =
    type === 'scholarship'
      ? Object.entries(countries).map(([id, c]) => ({ id, name: c.en }))
      : data.countries;
  const [query, setQuery] = useState(q);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [choices, setChoices] = useState({ country, degree, likely, ...study });
  const countryInput = useRef<HTMLInputElement>(null);
  const changeChoice = (key: keyof typeof choices, value: string | string[]) =>
    setChoices(catalogSearch.parse({ ...choices, [key]: value }));
  const [detailID, setDetailID] = useState<string | null>(detail ?? null);
  const [previousDetail, setPreviousDetail] = useState(detail);
  if (previousDetail !== detail) {
    setPreviousDetail(detail);
    setDetailID(detail ?? null);
  }
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const [comparing, setComparing] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [limitMessage, setLimitMessage] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  useEffect(() => {
    const timeout = setTimeout(() => {
      setLimitMessage('');
      setToastMessage('');
    }, 4200);
    return () => clearTimeout(timeout);
  }, [limitMessage, toastMessage]);
  const grid = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const focusReturn = useRef<HTMLElement>(null);
  useEffect(() => {
    if (detail) focusReturn.current = searchInput.current;
  }, [detail]);
  const previous = useRef(new Map<string, { x: number; y: number }>());
  const countText = `${data.total} ${data.total === 1 ? 'opportunity' : 'opportunities'}`;
  const [previousQuery, setPreviousQuery] = useState(q);
  if (previousQuery !== q) {
    setPreviousQuery(q);
    setQuery(q);
  }
  useLayoutEffect(() => {
    const current = new Map<string, { x: number; y: number }>();
    const animations: Animation[] = [];
    for (const card of grid.current?.querySelectorAll<HTMLElement>('[data-opportunity]') || []) {
      const rect = card.getBoundingClientRect();
      const position = { x: rect.x + window.scrollX, y: rect.y + window.scrollY };
      const old = previous.current.get(card.dataset.opportunity!);
      current.set(card.dataset.opportunity!, position);
      if (
        !old ||
        motion === 'off' ||
        matchMedia('(prefers-reduced-motion:reduce)').matches ||
        rect.bottom < 0 ||
        rect.top > innerHeight + 120
      )
        continue;
      const movement = animateListMove(card, old, position);
      if (movement) animations.push(movement);
    }
    previous.current = current;
    return () => animations.forEach((animation) => animation.cancel());
  }, [data, filtersOpen, motion]);
  const rememberRows = () => {
    previous.current = new Map(
      Array.from(grid.current?.querySelectorAll<HTMLElement>('[data-opportunity]') || []).map(
        (card) => {
          const rect = card.getBoundingClientRect();
          return [
            card.dataset.opportunity!,
            { x: rect.x + window.scrollX, y: rect.y + window.scrollY },
          ];
        },
      ),
    );
  };
  const update = async (changes: Partial<CatalogSearch>) => {
    const focused = document.activeElement;
    rememberRows();
    await navigate({ search: { ...search, ...changes }, replace: true, resetScroll: false });
    // The pending screen hides the controls; restore focus only if the user has not moved it.
    if (
      focused instanceof HTMLElement &&
      focused.isConnected &&
      document.activeElement === document.body
    )
      focused.focus({ preventScroll: true });
  };
  const reset = async () => {
    const defaults = catalogSearch.parse({});
    setQuery('');
    setChoices(defaults);
    await update(defaults);
    searchInput.current?.focus();
  };
  const selected = [country, ...study.moreCountries].filter(Boolean);
  const applied = [
    ...(study.applyFrom.length === 1 && study.applyFrom[0] === 'indonesia'
      ? []
      : study.applyFrom.map((id) => ({
          key: 'applyFrom-' + id,
          label: 'Apply from ' + countryNames([id]),
          remove: { applyFrom: study.applyFrom.filter((value) => value !== id) },
        }))),
    !study.applyFrom.length && {
      key: 'applyFrom',
      label: 'Any application location',
      remove: { applyFrom: ['indonesia'] },
    },
    study.noPriorTies && {
      key: 'noPriorTies',
      label: 'Exclude required prior foreign ties',
      remove: { noPriorTies: false },
    },
    study.noDeparture && {
      key: 'noDeparture',
      label: noDepartureLabel,
      remove: { noDeparture: false },
    },
    study.fullFunding && {
      key: 'fullFunding',
      label: 'Full Funding',
      remove: { fullFunding: false },
    },
    likely && { key: 'likely', label: 'Include Likely Matches', remove: { likely: false } },
    ...selected.map((id) => {
      const [country = '', ...moreCountries] = selected.filter((value) => value !== id);
      return {
        key: 'country-' + id,
        label: regions.get(id) ?? countryNames([id]),
        remove: { country, moreCountries },
      };
    }),
    degree && { key: 'degree', label: degreeName(degree), remove: { degree: '' as const } },
    ...studyKeys.flatMap((key) => {
      const value = study[key];
      return (Array.isArray(value) ? value : value ? [value] : []).map((id) => ({
        key: Array.isArray(value) ? key + '-' + id : key,
        label: studyFilters[key].values.get(id) ?? id,
        remove: { [key]: Array.isArray(value) ? value.filter((item) => item !== id) : '' },
      }));
    }),
  ].filter((item) => !!item);
  const regionList = [...regions].map(([id, name]) => ({ id, name }));
  const requirements = [
    {
      key: 'noPriorTies',
      show: true,
      label: 'Exclude required prior foreign ties',
      info: 'Hide opportunities that need an earlier link to another country, such as citizenship, a degree or residence there.',
    },
    {
      key: 'noDeparture',
      show: type === 'all' || type === 'scholarship',
      label: noDepartureLabel,
      info: 'Hide scholarships with a binding duty to leave after study. Funded return travel alone is not a duty to leave. This filter does not confirm immigration permission or work rights.',
    },
    {
      key: 'fullFunding',
      show: true,
      label: 'Full Funding',
      info: 'Show awards that cover tuition, housing and normal living costs. You may still need your own money for one-off upfront fees and airfare.',
    },
    {
      key: 'likely',
      show: true,
      label: 'Include Likely Matches',
      info: 'Also show options that match only if some stated assumptions hold. We label each assumption.',
    },
  ] as const;
  const compare = (id: string) => {
    if (!comparing.includes(id) && comparing.length === 3) {
      setLimitMessage('Choose up to 3 opportunities to keep the comparison clear.');
      return;
    }
    const next = comparing.includes(id)
      ? comparing.filter((value) => value !== id)
      : [...comparing, id];
    setComparing(next);
    setLimitMessage('');
    setAnnouncement(`${next.length} opportunities selected for comparison`);
  };
  return (
    <div>
      <CatalogHeader
        scholarships={data.scholarships}
        universities={data.universities}
        destinations={data.countries.length}
        onDestinations={() => {
          focusReturn.current = document.activeElement as HTMLElement;
          setDestinationsOpen(true);
        }}
      />
      <section className="mb-[18px]" aria-label={'Search and filters'}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <div>
            <label htmlFor="search" className={labelClass}>
              {'Search opportunities'}
            </label>
            <div className="flex h-12 min-w-0 items-center gap-[10px] rounded-xl border border-[#a09184] bg-card bg-[linear-gradient(110deg,#ffffffb3,#ffffff00)] px-3 shadow-control [&>svg]:text-muted-foreground focus-within:outline-3 focus-within:outline-ring focus-within:outline-offset-2">
              <Icon name="search" />
              <Input
                ref={searchInput}
                id="search"
                name="q"
                type="search"
                autoComplete="off"
                maxLength={250}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  void update({ q: event.target.value, page: 1 });
                }}
                placeholder={'Scholarship, university, or destination'}
              />
            </div>
          </div>
          <Button
            ref={filterButton}
            variant="outline"
            aria-expanded={filtersOpen}
            aria-controls="catalogFilterForm"
            onClick={() => {
              rememberRows();
              setChoices({ country, degree, likely, ...study });
              setFiltersOpen(!filtersOpen);
            }}
            className="h-12 py-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=540px)]:[&_svg]:size-[18px]"
          >
            <Icon name="filter" />
            {'Filters'}
            {applied.length > 0 && (
              <span
                aria-hidden="true"
                className="rounded-[5px] bg-muted px-[6px] text-[12px] [@media(width<=360px)]:hidden"
              >
                {applied.length}
              </span>
            )}
          </Button>
        </div>
        {filtersOpen && (
          <form
            id="catalogFilterForm"
            key={[country, degree].join('|')}
            aria-label={'Opportunity filters'}
            className="motion-element mt-[14px] flex flex-col gap-5 rounded-2xl border border-white/[.94] bg-card bg-[linear-gradient(110deg,#ffffffb3,transparent)] p-5 shadow-control backdrop-blur-[12px] backdrop-saturate-[104%] motion-safe:animate-reveal [@media(width<=540px)]:gap-4 [@media(width<=540px)]:p-[14px]"
            onSubmit={(event) => {
              event.preventDefault();
              setFiltersOpen(false);
              void update({
                country: choices.country,
                degree: choices.degree,
                likely: choices.likely,
                ...studySearch.parse(choices),
                page: 1,
              }).then(() => {
                filterButton.current?.focus();
                setAnnouncement('Filters applied.');
                setToastMessage('Filters applied.');
                setLimitMessage('');
              });
            }}
          >
            <div className={filterGrid}>
              <Field className="block min-w-0 col-span-2 [@media(width<=1100px)]:col-span-full">
                <label className={labelClass} htmlFor="countryFilter">
                  Destination
                </label>
                <DestinationPicker
                  id="countryFilter"
                  inputRef={countryInput}
                  regions={regionList}
                  countries={destinations}
                  value={[choices.country, ...choices.moreCountries].filter(Boolean)}
                  onChange={([country = '', ...moreCountries]) =>
                    setChoices({ ...choices, country, moreCountries })
                  }
                />
              </Field>
              <Field className="block min-w-0">
                <label className={labelClass} htmlFor="degreeFilter">
                  {'Degree level'}
                </label>
                <SelectPicker
                  id="degreeFilter"
                  name="degree"
                  value={choices.degree}
                  onChange={(value) => changeChoice('degree', value)}
                  options={[
                    { id: '', name: 'All degree levels' },
                    ...['S1', 'S2', 'S3'].map((id) => ({ id, name: degreeName(id) })),
                  ]}
                />
              </Field>
              <Field className="block min-w-0">
                <label className={labelClass} htmlFor="applyFrom">
                  Apply from
                </label>
                <MultiSelectPicker
                  id="applyFrom"
                  label="application countries"
                  placeholder="Any application location"
                  value={choices.applyFrom}
                  onChange={(applyFrom) => setChoices({ ...choices, applyFrom })}
                  options={applicationCountries.map(([id, country]) => ({ id, name: country.en }))}
                />
              </Field>
              {studyKeys
                .filter(
                  (key) =>
                    key === 'teachingLanguage' ||
                    type === 'scholarship' ||
                    (type === 'all' && key === 'subject'),
                )
                .map((key) => (
                  <Field key={key} className="block min-w-0">
                    <label className={labelClass} htmlFor={key}>
                      {studyFilters[key].label}
                    </label>
                    {key === 'subject' || key === 'teachingLanguage' ? (
                      <MultiSelectPicker
                        id={key}
                        name={key}
                        label={key === 'subject' ? 'subjects' : 'teaching languages'}
                        value={choices[key]}
                        onChange={(value) => changeChoice(key, value)}
                        options={[...studyFilters[key].values].map(([id, name]) => ({ id, name }))}
                      />
                    ) : (
                      <SelectPicker
                        id={key}
                        name={key}
                        value={choices[key]}
                        onChange={(value) => changeChoice(key, value)}
                        options={[
                          { id: '', name: 'Any' },
                          ...[...studyFilters[key].values].map(([id, name]) => ({ id, name })),
                        ]}
                      />
                    )}
                  </Field>
                ))}
            </div>
            <fieldset className="min-w-0 border-t border-[#e4d9ce] pt-4">
              <legend className="float-left mb-2 w-full text-[14px] font-[650]">
                Requirements
              </legend>
              <div className="clear-both grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-x-6 gap-y-1">
                {requirements
                  .filter((item) => item.show)
                  .map((item) => (
                    <div key={item.key} className="flex min-h-11 items-center gap-1">
                      <label className="flex min-h-11 cursor-pointer items-center gap-[10px] text-[15px]">
                        <input
                          type="checkbox"
                          className="size-[18px] shrink-0 accent-primary"
                          checked={choices[item.key]}
                          onChange={(event) =>
                            setChoices({ ...choices, [item.key]: event.target.checked })
                          }
                        />
                        {item.label}
                      </label>
                      <InfoTip label={item.label}>{item.info}</InfoTip>
                    </div>
                  ))}
              </div>
            </fieldset>
            <div className="flex items-center justify-end gap-2 border-t border-[#e4d9ce] pt-4 [@media(width<=540px)]:[&>button]:flex-1">
              <Button
                type="button"
                variant="ghost"
                className="px-[10px] py-[10px]"
                onClick={() => {
                  setChoices(catalogSearch.parse({}));
                  countryInput.current?.focus();
                }}
              >
                {'Reset choices'}
              </Button>
              <Button type="submit">{'Apply filters'}</Button>
            </div>
          </form>
        )}
        {applied.length > 0 && (
          <div aria-label={'Applied filters'} className="mt-3 flex flex-wrap items-center gap-2">
            {applied.map((item) => (
              <button
                key={item.key}
                className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[#cbbbad] bg-muted px-3 py-2 text-[14px] text-[#594638] hover:bg-[#e8ddd1] [&_.icon]:size-4"
                aria-label={'Remove filter ' + item.label}
                onClick={() => {
                  setChoices((draft) => removeFromDraft(draft, item));
                  void update({ ...item.remove, page: 1 }).then(() => {
                    filterButton.current?.focus();
                    setAnnouncement('Filters updated.');
                  });
                }}
              >
                {item.label}
                <Icon name="close" />
              </button>
            ))}
            <Button
              variant="ghost"
              onClick={() => void reset()}
              className="px-0 font-[650] text-[#9a3717]"
            >
              {'Clear all'}
            </Button>
          </div>
        )}
      </section>
      <div className="my-[18px] flex flex-wrap items-center justify-between gap-3 [@media(width<=540px)]:flex-col [@media(width<=540px)]:items-stretch [@media(width<=540px)]:gap-3">
        <ToggleGroup
          className="flex-wrap [@media(width>540px)]:shrink-0"
          aria-label={'Opportunity type'}
          value={[type]}
          onValueChange={(values) => {
            const value = values[0];
            if (
              value === 'all' ||
              value === 'scholarship' ||
              value === 'admission' ||
              value === 'university'
            ) {
              if (!(
                (type === 'all' || type === 'scholarship') &&
                (value === 'all' || value === 'scholarship')
              ))
                setChoices((draft) => ({
                  ...draft,
                  ...studySearch.parse({}),
                  moreCountries: draft.moreCountries,
                  teachingLanguage: draft.teachingLanguage,
                }));
              void update({
                type: value,
                ...((type === 'all' || type === 'scholarship') &&
                (value === 'all' || value === 'scholarship')
                  ? {}
                  : {
                      ...studySearch.parse({}),
                      moreCountries: study.moreCountries,
                      teachingLanguage: study.teachingLanguage,
                    }),
                page: 1,
              });
            }
          }}
        >
          <ToggleGroupItem value="all">{'All'}</ToggleGroupItem>
          <ToggleGroupItem value="scholarship">{'Scholarship'}</ToggleGroupItem>
          <ToggleGroupItem value="admission">{'Admission'}</ToggleGroupItem>
          <ToggleGroupItem value="university">{'University'}</ToggleGroupItem>
        </ToggleGroup>
        <div className="flex min-w-0 max-w-full items-center gap-2 [@media(width<=540px)]:w-full">
          <output className="block mr-auto whitespace-nowrap pr-2 text-[13px] text-muted-foreground">
            {countText}
          </output>
          <label
            htmlFor="sortFilter"
            className="whitespace-nowrap text-[13px] text-muted-foreground [@media(width<=420px)]:sr-only"
          >
            Sort results
          </label>
          <SelectPicker
            id="sortFilter"
            name="sort"
            className="w-auto min-w-0 flex-1"
            value={sort}
            onChange={(value) =>
              void update({ sort: catalogSearch.shape.sort.parse(value), page: 1 })
            }
            options={[
              { id: 'recommended', name: 'Your preferences first' },
              { id: 'qs', name: 'QS rank' },
              { id: 'the', name: 'THE rank' },
              { id: 'name', name: 'Name A–Z' },
            ]}
          />
        </div>
      </div>
      <section
        ref={grid}
        tabIndex={-1}
        className="catalog-grid grid grid-cols-3 gap-4 outline-none max-[1100px]:grid-cols-2 max-[760px]:grid-cols-1"
        aria-label={'Study opportunities'}
      >
        {data.items.length ? (
          data.items.map((opportunity) => (
            <CatalogCard
              key={opportunity.id}
              opportunity={opportunity}
              match={data.matches.get(opportunity.id)}
              reasons={preferenceReasons(opportunity, goals.data?.profile ?? emptyProfile)}
              compared={comparing.includes(opportunity.id)}
              onCompare={() => compare(opportunity.id)}
              onDetail={(event) => {
                focusReturn.current = event.currentTarget;
                setDetailID(opportunity.id);
              }}
            />
          ))
        ) : (
          <Empty className="col-span-full rounded-[14px] border border-dashed border-[#d2c3b6] bg-[#fcfaf7] px-6 py-8 text-center">
            <img
              src="/assets/discovery/majo-rest.svg"
              alt=""
              width="100"
              height="92"
              className="mx-auto mb-3 w-[100px]"
            />
            <h2 className="mb-[10px] text-[22px] leading-[1.25] font-bold tracking-[-.025em]">
              {'No opportunities match these filters.'}
            </h2>
            <p className="mx-auto mb-[18px] max-w-[500px] text-muted-foreground">
              {
                'Try another destination or degree level. You can also search with a shorter program name.'
              }
            </p>
            <Button variant="outline" onClick={() => void reset()}>
              {'Reset filters'}
            </Button>
          </Empty>
        )}
      </section>
      {data.pages > 1 && (
        <nav
          aria-label={'Catalog pages'}
          className="mt-5 flex flex-wrap items-center justify-center gap-4"
        >
          {[-1, 0, 1].map((direction) =>
            direction === 0 ? (
              <span
                key="count"
                className="text-[14px] text-muted-foreground"
              >{`Showing ${(data.page - 1) * 12 + 1}–${Math.min(data.page * 12, data.total)} of ${data.total} opportunities`}</span>
            ) : (
              <Button
                key={direction}
                variant="outline"
                className="disabled:opacity-55"
                disabled={direction < 0 ? data.page === 1 : data.page === data.pages}
                onClick={() =>
                  void update({ page: data.page + direction }).then(() => {
                    grid.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
                    grid.current?.focus({ preventScroll: true });
                  })
                }
              >
                {direction < 0 ? 'Previous' : 'Next'}
              </Button>
            ),
          )}
        </nav>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-[9px] rounded-[11px] border border-[#e0d1c0] bg-[#f4eee7] px-[18px] py-4 text-[14px] text-[#594638] [@media(width<=540px)]:px-4 [@media(width<=540px)]:py-[14px] [&>.icon]:size-[18px]">
        <Icon name="plus" />
        <span>{'Can’t find your opportunity?'}</span>
        {sessionId ? (
          <PrivateOpportunityDialog key={sessionId} textTrigger>
            {'Add it to My plans'}
          </PrivateOpportunityDialog>
        ) : (
          <LoginDialog
            trigger={
              <button
                aria-label="Add it to My plans"
                className="min-h-11 py-2 font-[650] text-[#9a3717] [@media(width<=540px)]:ml-[26px]"
              />
            }
          >
            {'Add it to My plans'}
          </LoginDialog>
        )}
      </div>
      <p className="mt-5 text-[13px] text-muted-foreground">
        {'Rankings do not determine eligibility or admission chances.'}{' '}
        <a
          className="text-[#9a3717] underline underline-offset-[3px]"
          href="https://www.topuniversities.com/world-university-rankings"
          target="_blank"
          rel="noopener noreferrer"
        >
          QS World University Rankings 2027
        </a>{' '}
        ·{' '}
        <a
          className="text-[#9a3717] underline underline-offset-[3px]"
          href="https://www.timeshighereducation.com/world-university-rankings/2027/world-ranking"
          target="_blank"
          rel="noopener noreferrer"
        >
          Times Higher Education World University Rankings 2027
        </a>
      </p>
      <Footer />
      {comparing.length > 0 && (
        <aside
          aria-label={'Comparison selection'}
          className="fixed bottom-5 left-[calc(var(--rail)+(100%-var(--rail))/2)] z-30 flex w-[min(760px,calc(100%-var(--rail)-40px))] -translate-x-1/2 items-center justify-between gap-4 rounded-[13px] border border-white/[.94] bg-white/[.94] bg-[linear-gradient(140deg,#ffffff99,transparent_70%)] px-[18px] py-[14px] shadow-[0_14px_38px_#31353c1f,0_2px_6px_#31353c0a,inset_0_1px_0_#fff] backdrop-blur-[20px] backdrop-saturate-[108%] [@media(width<=760px)]:bottom-[calc(98px+env(safe-area-inset-bottom,0px))] [@media(width<=760px)]:left-1/2 [@media(width<=760px)]:w-[calc(100%-28px)] [@media(width<=540px)]:items-start [@media(width<=540px)]:gap-[10px] [@media(width<=540px)]:p-3 [@media(width<=480px)]:grid [@media(width<=480px)]:grid-cols-1 [@media(width<=480px)]:gap-2"
        >
          <div>
            <strong className="text-[15px] [@media(width<=540px)]:text-[14px]">{`${comparing.length} ${comparing.length === 1 ? 'option' : 'options'} selected`}</strong>
            <p className="text-[13px] text-muted-foreground">
              {comparing.length < 2
                ? 'Choose one more to compare.'
                : 'Review funding, degrees, and requirements.'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-[10px] [@media(width<=540px)]:gap-[6px] [@media(width<=480px)]:justify-end">
            <Button
              disabled={comparing.length < 2}
              onClick={(event) => {
                focusReturn.current = event.currentTarget;
                setComparisonOpen(true);
              }}
              className="whitespace-nowrap disabled:opacity-55 [@media(width<=540px)]:px-[10px] [@media(width<=540px)]:py-[10px] [@media(width<=540px)]:text-[13px]"
            >
              <Icon name="compare" />
              {'Compare'}
              {comparing.length >= 2 ? ` (${comparing.length})` : ''}
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={'Clear comparison selection'}
              onClick={() => {
                setComparing([]);
                setLimitMessage('');
                setAnnouncement('Comparison selection cleared.');
                searchInput.current?.focus();
              }}
              className="rounded-[9px] bg-muted bg-none shadow-none"
            >
              <Icon name="close" />
            </Button>
          </div>
        </aside>
      )}
      {!comparing.length && (
        <BackToTop focusTarget={searchInput} className="right-[18px] bottom-5 z-30" />
      )}
      {(limitMessage || toastMessage) && (
        <ToastProvider timeout={4200}>
          <CatalogToast message={limitMessage || toastMessage} limit={Boolean(limitMessage)} />
        </ToastProvider>
      )}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>
      <Dialog
        open={detailID !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDetailID(null);
            if (detail)
              void navigate({
                search: (previous) => ({ ...previous, detail: undefined }),
                replace: true,
              });
          }
        }}
      >
        {detailID && (
          <OpportunityDetail
            key={detailID}
            id={detailID}
            match={data.matches.get(detailID)}
            finalFocus={focusReturn}
          />
        )}
      </Dialog>
      <Dialog open={comparisonOpen} onOpenChange={setComparisonOpen}>
        {comparisonOpen && (
          <ComparisonDetail
            matches={data.comparisonMatches}
            ids={comparing}
            finalFocus={focusReturn}
          />
        )}
      </Dialog>
      <Dialog open={destinationsOpen} onOpenChange={setDestinationsOpen}>
        {destinationsOpen && (
          <CountriesDialog
            countries={data.countries}
            finalFocus={focusReturn}
            onSelect={(id) => {
              setDestinationsOpen(false);
              void update({ country: id, moreCountries: [], page: 1 }).then(() => {
                window.scrollTo({ top: 0, behavior: 'instant' });
                document.getElementById('main')?.focus({ preventScroll: true });
              });
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
function CatalogToast({ message, limit }: { message: string; limit: boolean }) {
  const { add, close, toasts } = useToastManager();
  useEffect(() => {
    const id = add({ title: message, timeout: 4200 });
    return () => close(id);
  }, [message, add, close]);
  return (
    <ToastPortal>
      <ToastViewport
        role={limit ? 'alert' : undefined}
        aria-label={undefined}
        aria-live="polite"
        className="pointer-events-none fixed right-6 bottom-6 z-40 max-w-[calc(100%-32px)] [@media(width<=760px)]:right-[14px] [@media(width<=760px)]:bottom-[calc(98px+env(safe-area-inset-bottom,0px))]"
      >
        {toasts
          .filter((toast) => toast.transitionStatus !== 'ending')
          .map((toast) => (
            <Toast
              key={toast.id}
              toast={toast}
              role={undefined}
              tabIndex={-1}
              className="pointer-events-none flex max-w-[420px] items-center gap-[10px] rounded-[10px] border border-[#506274] bg-foreground px-[17px] py-[14px] text-[14px] text-white shadow-[0_8px_24px_#20344625] [&>.icon]:size-[19px]"
            >
              <Icon name="check" />
              <ToastTitle render={<span />} />
            </Toast>
          ))}
      </ToastViewport>
    </ToastPortal>
  );
}
export function CatalogLoading() {
  return (
    <section aria-busy="true" aria-label={'Loading opportunities'}>
      <p>{'Loading opportunities…'}</p>
      <Skeleton className="h-[394px] w-full max-w-[371px]" />
    </section>
  );
}
export function CatalogError() {
  const router = useRouter();
  const boundary = useQueryErrorResetBoundary();
  useEffect(() => boundary.reset(), [boundary]);
  return (
    <section role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-bold">{'Could not load opportunities.'}</h1>
      <p>{'Check your connection and try again.'}</p>
      <Button variant="outline" onClick={() => void router.invalidate()}>
        {'Try again'}
      </Button>
    </section>
  );
}
