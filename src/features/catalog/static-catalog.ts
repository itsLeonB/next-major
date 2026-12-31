import discovery from '../../../assets/catalog/generated/v2/discovery.json';
import type { PublicOpportunity } from './source';
import { publishedTeachingLanguage, type PublishedProgram } from './yaml-source';

export const catalogVersion = discovery.version;

export async function fetchStaticProgram(
  id: string,
  signal?: AbortSignal,
): Promise<PublishedProgram> {
  const response = await fetch(
    '/assets/catalog/v2/' + catalogVersion + '/programs/' + id + '.json',
    { signal },
  );
  if (!response.ok) throw new Error('Degree Program unavailable');
  const detail = await response.json<{
    schemaVersion: number;
    version: string;
    program: PublishedProgram;
  }>();
  const language = publishedTeachingLanguage.safeParse(detail.program?.language);
  if (
    detail.schemaVersion !== discovery.schemaVersion ||
    detail.version !== catalogVersion ||
    detail.program?.id !== id ||
    !language.success
  )
    throw new Error('Catalog version mismatch');
  return { ...detail.program, language: language.data };
}

// The build validates these records; JSON omits undefined optional display fields.
function validLanguages(card: PublicOpportunity) {
  const summary = card.catalogSummary;
  if (!summary) return false;
  const language = publishedTeachingLanguage.safeParse(summary.language);
  const options = (summary.studyOptions ?? []).map((option) => ({
    option,
    language: publishedTeachingLanguage.safeParse(option.language),
  }));
  if (!language.success || options.some((item) => !item.language.success)) return false;
  summary.language = language.data;
  for (const item of options) {
    if (item.language.success) item.option.language = item.language.data;
  }
  return true;
}
export const staticCatalog = discovery.entries.map((entry) => {
  const card = entry.card as unknown as PublicOpportunity;
  if (discovery.schemaVersion !== 2 || !validLanguages(card))
    throw new Error('Catalog version mismatch');
  return card;
});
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
    detail.card.id !== id ||
    !validLanguages(detail.card)
  )
    throw new Error('Catalog version mismatch');
  return detail.card;
}
