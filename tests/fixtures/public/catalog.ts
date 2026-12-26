import { readFileSync } from 'node:fs';
import type { PublicOpportunity } from '../../../src/features/catalog/source';

const index = JSON.parse(readFileSync(process.env.NEXTMAJOR_PUBLIC_INDEX ?? 'public/assets/catalog/v1/discovery.json', 'utf8')) as { entries: { card: PublicOpportunity }[] };
export const listings = index.entries.map(entry => entry.card).filter(card => !['archive-award', 'retired-award', 'gks', 'daad-all-disciplines'].includes(card.id));
export const destinations = (p: PublicOpportunity) => p.catalogSummary?.kind === 'university' ? [p.countryID].filter(Boolean) : p.catalogSummary!.destinations;
