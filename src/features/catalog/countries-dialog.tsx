import type { RefObject } from 'react';
import { Icon } from '../../components/icon';
import { CatalogModal } from './catalog-dialogs';
import type { discover } from './discovery';

const countryArtwork = Object.fromEntries(
  Object.keys(import.meta.glob('/assets/countries/*')).map((path) => [
    path.split('/').pop()!.split('.')[0],
    path,
  ]),
);
export function CountriesDialog({
  countries,
  finalFocus,
  onSelect,
}: {
  countries: ReturnType<typeof discover>['countries'];
  finalFocus: RefObject<HTMLElement | null>;
  onSelect: (id: string) => void;
}) {
  return (
    <CatalogModal
      wide
      finalFocus={finalFocus}
      title={'One world, many possibilities.'}
      description={'Start with a destination you’re curious about.'}
    >
      <div className="grid grid-cols-3 gap-[14px] [@media(width<=760px)]:grid-cols-2 [@media(width<=540px)]:gap-3 [@media(width<=360px)]:grid-cols-1">
        {countries.map((c) => (
          <button
            key={c.id}
            className="min-w-0 overflow-hidden rounded-[18px] border border-white/[.94] bg-card bg-[linear-gradient(135deg,#ffffffb3,transparent_72%)] text-left shadow-card hover:border-[#789780]"
            onClick={() => onSelect(c.id)}
          >
            <img
              src={countryArtwork[c.id] || '/assets/countries/global.svg'}
              alt={c.alt}
              width="600"
              height="400"
              loading="lazy"
              className="aspect-[16/9] w-full object-cover"
            />
            <div className="flex items-center justify-between gap-2 px-4 py-[14px]">
              <div className="min-w-0">
                <h3 className="text-[16px] leading-[1.25] font-bold tracking-[-.015em] [@media(width<=540px)]:text-[15px]">
                  {c.name}
                </h3>
                <p className="mt-1 text-[13px] text-muted-foreground">{`${c.count} ${c.count === 1 ? 'opportunity' : 'opportunities'} to explore`}</p>
              </div>
              <span className="text-[#5d5149] [&>.icon]:size-[18px] [@media(width<=540px)]:hidden">
                <Icon name="compass" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </CatalogModal>
  );
}
