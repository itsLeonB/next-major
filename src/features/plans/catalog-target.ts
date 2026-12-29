import type { PublicOpportunity } from '../catalog/source';
import { z } from 'zod';
import { catalogTarget, planInput } from './preparation';
import { httpsURL, sourceID } from '../catalog/source';

export const targetInput = planInput.extend({
  opportunityId: sourceID,
  roundId: sourceID.optional(),
});
export type TargetChange = Omit<z.infer<typeof targetInput>, 'initiatingSessionId'>;
export type CatalogLookup = (id: string) => Promise<PublicOpportunity | undefined>;

// Store only the public fields the Plan needs, never a copy of the whole listing.
export const catalogSnapshot = z.object({
  legacyAwardId: sourceID.optional(),
  round: z.object({ id: sourceID, name: z.string() }).optional(),
  id: sourceID,
  kind: catalogTarget.shape.kind,
  name: z.string(),
  provider: z.string(),
  summary: z.string(),
  url: httpsURL,
  country: z.string(),
  countryName: z.string(),
  levels: z.array(z.enum(['S1', 'S2', 'S3'])),
});
export type CatalogSnapshot = z.infer<typeof catalogSnapshot>;

export function snapshot(card: PublicOpportunity, round?: { id: string; name: string }) {
  return catalogSnapshot.parse({
    ...card,
    round,
    kind: card.catalogSummary?.kind,
    country: card.countryID,
    countryName: card.country,
  });
}
