import { useMemo, type ReactNode, type Ref } from 'react';
import { Combobox } from '@base-ui/react/combobox';
import { Popover } from '@base-ui/react/popover';
import { Icon } from '../../components/icon';
import { countryNames } from './country-names';

type Place = { id: string; name: string };
type PlaceGroup = { value: string; items: Place[] };

export function DestinationPicker({
  id,
  regions,
  countries,
  value,
  onChange,
  inputRef,
}: {
  id: string;
  regions: Place[];
  countries: Place[];
  value: string[];
  onChange: (ids: string[]) => void;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const groups = useMemo<PlaceGroup[]>(
    () => [
      { value: 'Regions', items: regions },
      {
        value: 'Countries and territories',
        items: [...countries].sort((a, b) => a.name.localeCompare(b.name, 'en-GB')),
      },
    ],
    [regions, countries],
  );
  const byID = useMemo(
    () =>
      new Map(groups.flatMap((group) => group.items.map((place) => [place.id, place] as const))),
    [groups],
  );
  // Keep selections outside the current option list, such as a country with no active Opportunities.
  const selected = value.map((id) => byID.get(id) ?? { id, name: countryNames([id]) });
  return (
    <Combobox.Root
      multiple
      autoHighlight
      items={groups}
      value={selected}
      onValueChange={(places) => onChange(places.map((place) => place.id))}
      itemToStringLabel={(place: Place) => place.name}
      isItemEqualToValue={(a: Place, b: Place) => a.id === b.id}
    >
      <Combobox.InputGroup className="relative flex min-h-[48.8px] w-full min-w-0 cursor-text items-center rounded-xl border border-[#a09184] bg-white py-[6px] pr-[72px] pl-2 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring">
        <Combobox.Chips
          className="flex w-full min-w-0 flex-wrap items-center gap-[6px]"
          aria-label={selected.length ? 'Selected destinations' : undefined}
        >
          {selected.map((place) => (
            <Combobox.Chip
              key={place.id}
              aria-label={place.name}
              className="flex max-w-full items-center gap-1 rounded-lg border border-[#cbbbad] bg-muted py-[3px] pr-1 pl-[9px] text-[14px] leading-[1.4] text-[#594638] outline-none data-highlighted:border-ring data-highlighted:bg-[#e8ddd1]"
            >
              <span className="truncate">{place.name}</span>
              <Combobox.ChipRemove
                aria-label={'Remove ' + place.name}
                className="grid size-6 shrink-0 place-items-center rounded-md hover:bg-[#ddcfc1] [&_.icon]:size-[14px]"
              >
                <Icon name="close" />
              </Combobox.ChipRemove>
            </Combobox.Chip>
          ))}
          <Combobox.Input
            id={id}
            ref={inputRef}
            placeholder={selected.length ? 'Add another' : 'All destinations'}
            className="h-[34px] min-w-[120px] flex-1 border-0 bg-transparent px-1 text-[16px] outline-none placeholder:text-muted-foreground"
          />
        </Combobox.Chips>
        <div className="absolute top-[7px] right-[6px] flex items-center">
          <Combobox.Clear
            aria-label="Clear destinations"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted [&_.icon]:size-4"
          >
            <Icon name="close" />
          </Combobox.Clear>
          <Combobox.Trigger
            aria-label="Show destinations"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="currentColor">
              <path d="M12 6H4l4 4.5z" />
            </svg>
          </Combobox.Trigger>
        </div>
      </Combobox.InputGroup>
      <Combobox.Portal>
        <Combobox.Positioner className="z-50 outline-none" sideOffset={6}>
          <Combobox.Popup className="w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_12px_32px_#31353c1f,0_2px_6px_#31353c0a] transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-[.98] data-ending-style:opacity-0 data-starting-style:scale-[.98] data-starting-style:opacity-0">
            <Combobox.Empty>
              <p className="px-4 py-3 text-[14px] text-muted-foreground">No destinations match.</p>
            </Combobox.Empty>
            <Combobox.List className="max-h-[min(22rem,var(--available-height))] overflow-y-auto overscroll-contain p-1 outline-0 data-empty:p-0">
              {(group: PlaceGroup) => (
                <Combobox.Group key={group.value} items={group.items} className="pb-1 last:pb-0">
                  <Combobox.GroupLabel className="px-3 pt-2 pb-1 text-[12px] font-[650] tracking-[.02em] text-muted-foreground uppercase">
                    {group.value}
                  </Combobox.GroupLabel>
                  <Combobox.Collection>
                    {(place: Place) => (
                      <Combobox.Item
                        key={place.id}
                        value={place}
                        className="grid min-h-10 cursor-default grid-cols-[18px_1fr] items-center gap-2 rounded-lg px-3 text-[15px] outline-none select-none data-highlighted:bg-muted"
                      >
                        <Combobox.ItemIndicator className="col-start-1 text-primary [&_.icon]:size-[18px]">
                          <Icon name="check" />
                        </Combobox.ItemIndicator>
                        <span className="col-start-2">{place.name}</span>
                      </Combobox.Item>
                    )}
                  </Combobox.Collection>
                </Combobox.Group>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

// A toggletip: opens on tap, click or hover, so touch screens can read it too.
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={150}
        aria-label={'About ' + label}
        className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring data-popup-open:text-foreground [&_.icon]:size-[18px]"
      >
        <Icon name="info" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} className="z-50">
          <Popover.Popup className="max-w-[min(300px,var(--available-width))] origin-(--transform-origin) rounded-[10px] bg-foreground px-[14px] py-[10px] text-[14px] leading-[1.5] text-white shadow-[0_8px_24px_#20344625] transition-[scale,opacity] duration-150 ease-out outline-none data-ending-style:scale-[.97] data-ending-style:opacity-0 data-starting-style:scale-[.97] data-starting-style:opacity-0">
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
