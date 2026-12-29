import '@tanstack/react-start/server-only';
import countries from '../../assets/countries.json';
import { staticCatalog } from '../features/catalog/static-catalog';
import { readStaticOpportunity } from '../features/catalog/static-catalog.server';
import { milestoneKey, validDate } from '../features/calendar/calendar-model';
import type { PublishedDate } from '../features/catalog/yaml-source';

const day = (value?: PublishedDate) => (typeof value === 'string' ? value : value?.date);
const clock = (value?: PublishedDate) =>
  typeof value === 'object' && value.time
    ? `${value.date} ${value.time} ${value.timeZone ?? ''}`.trim()
    : '';

export async function readCalendar() {
  const schedules = await Promise.all(
    staticCatalog
      .filter((item) => item.catalogSummary?.hasRounds)
      .map(async (item) => {
        const rounds = (await readStaticOpportunity(item.id))?.catalog?.rounds;
        if (!rounds) throw new Error('Calendar Rounds unavailable');
        return {
          id: item.id,
          kind: item.catalogSummary!.kind,
          name: item.name,
          provider: item.provider,
          destinations: item.catalogSummary!.destinations,
          rounds,
        };
      }),
  );
  const events = schedules.flatMap(({ id, kind, rounds }) => {
    const { name, provider, countryID, country, logoPath, logoLabel, logoDark } =
      staticCatalog.find((item) => item.id === id)!;
    const opportunity = {
      id,
      kind,
      name,
      provider,
      countryID,
      country,
      logoPath,
      logoLabel,
      logoDark,
    };
    return rounds.flatMap((round) =>
      [round, ...(round.routes ?? [])].flatMap((record) => {
        if (record.verification.status !== 'confirmed') return [];
        return (record.milestones ?? []).flatMap((milestone) => {
          const from = 'period' in milestone ? milestone.period.start : milestone.date;
          const to = 'period' in milestone ? milestone.period.end : from;
          const start = day(from),
            end = day(to);
          if (!validDate(start) || !validDate(end) || start > end) return [];
          const route = record === round ? '' : record.id;
          return [
            {
              id: `catalog_${id}_${round.id}_${route}_${milestoneKey(milestone.name)}`,
              programId: id,
              opportunity,
              kind: 'official' as const,
              title: milestone.name,
              note: [record.name, clock(from), from !== to && clock(to)]
                .filter(Boolean)
                .join(' · '),
              sourceUrl: record.verification.officialSourceUrls[0]!,
              checkedAt: record.verification.lastCheckedAt,
              year: Number(start.slice(0, 4)),
              start,
              end,
              months: [] as number[],
            },
          ];
        });
      }),
    );
  });
  return {
    schedules,
    events,
    opportunities: staticCatalog.map(({ id, name }) => ({ id, name })),
    countries: Object.entries(countries)
      .filter(([id]) => schedules.some((item) => item.destinations.includes(id)))
      .map(([id, country]) => ({ id, name: country.en })),
  };
}
export type PublicCalendarEvent = Awaited<ReturnType<typeof readCalendar>>['events'][number];
