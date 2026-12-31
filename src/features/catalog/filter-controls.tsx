import { type ReactNode, type Ref } from 'react';
import { MultiSelectPicker } from '../../components/select-picker';
import { Popover } from '@base-ui/react/popover';
import { Icon } from '../../components/icon';
import { countryNames } from './country-names';

type Place = { id: string; name: string };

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
  const groups = [
    { value: 'Regions', items: regions },
    {
      value: 'Countries and territories',
      items: [...countries].sort((a, b) => a.name.localeCompare(b.name, 'en-GB')),
    },
  ];
  const byID = new Map(
    groups.flatMap((group) => group.items.map((place) => [place.id, place] as const)),
  );
  // Keep selections outside the current option list, such as a country with no active Opportunities.
  const missing = value
    .filter((id) => !byID.has(id))
    .map((id) => ({ id, name: countryNames([id]) }));
  return (
    <MultiSelectPicker
      id={id}
      label="destinations"
      placeholder="All destinations"
      inputRef={inputRef}
      groups={[
        ...groups,
        ...(missing.length ? [{ value: 'Selected destinations', items: missing }] : []),
      ]}
      value={value}
      onChange={onChange}
    />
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
