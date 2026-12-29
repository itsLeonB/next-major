import discovery from '../../../assets/catalog/generated/v1/discovery.json';
import type { PublicOpportunity } from './source';
import type { PublishedProgram } from './yaml-source';

export const catalogVersion = discovery.version;

export async function fetchStaticProgram(
  id: string,
  signal?: AbortSignal,
): Promise<PublishedProgram> {
  const response = await fetch(
    '/assets/catalog/v1/' + catalogVersion + '/programs/' + id + '.json',
    { signal },
  );
  if (!response.ok) throw new Error('Degree Program unavailable');
  const detail = await response.json<{
    schemaVersion: number;
    version: string;
    program: PublishedProgram;
  }>();
  if (
    detail.schemaVersion !== discovery.schemaVersion ||
    detail.version !== catalogVersion ||
    detail.program?.id !== id
  )
    throw new Error('Catalog version mismatch');
  return detail.program;
}

// The build validates these records; JSON omits undefined optional display fields.
export const staticCatalog = discovery.entries.map(
  (entry) => entry.card,
) as unknown as PublicOpportunity[];
export function staticDetailPath(id: string) {
  return discovery.entries.find((entry) => entry.id === id)?.detailPath;
}
export async function fetchStaticOpportunity(
  id: string,
  signal?: AbortSignal,
): Promise<PublicOpportunity> {
  const path = staticDetailPath(id);
  if (!path) throw new Error('Opportunity unavailable');
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error('Opportunity unavailable');
  return verifiedCard(id, await response.json());
}

export function verifiedCard(
  id: string,
  detail: {
    schemaVersion: number;
    version: string;
    opportunity?: { id: string };
    provider?: { id: string };
    card: PublicOpportunity;
  },
) {
  if (
    detail.schemaVersion !== discovery.schemaVersion ||
    detail.version !== discovery.version ||
    (detail.opportunity?.id ?? detail.provider?.id) !== id ||
    detail.card.id !== id
  )
    throw new Error('Catalog version mismatch');
  return detail.card;
}
