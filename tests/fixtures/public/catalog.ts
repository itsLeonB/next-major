import { readFileSync } from 'node:fs';
import type { PublicOpportunity } from '../../../src/features/catalog/source';

const index = JSON.parse(readFileSync(process.env.NEXTMAJOR_PUBLIC_INDEX ?? 'public/assets/catalog/v1/discovery.json', 'utf8')) as { entries: { card: PublicOpportunity }[] };
export const catalog = index.entries.map(entry => entry.card);

// Destination totals use the whole Catalog. Default browse also checks eligibility from Indonesia.
export const listings = catalog.filter(({ catalogSummary: summary }) => {
  if (summary?.discontinued) return false;
  if (!summary?.studyOptions) return true;
  return summary.studyOptions.some(({ pastYear, confidence, requiredPresence }) =>
    !pastYear && confidence.nationality === 'confirmed' && confidence.residence === 'confirmed'
    && confidence.attendance === 'confirmed'
    && requiredPresence?.every(step => step === 'remote' || step.includes('indonesia')));
});

export const destinations = (p: PublicOpportunity) => p.catalogSummary?.kind === 'university' ? [p.countryID].filter(Boolean) : p.catalogSummary!.destinations;
