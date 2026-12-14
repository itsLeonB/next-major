import { reviewedCatalog } from '../../scripts/import-opportunity';
import { publish, type PublicationMode } from './clerk-mock/control';

// Test data only. The fixture host uses the real maintainer entrypoint.
export function publicationData(mode: PublicationMode) {
const data = structuredClone(reviewedCatalog);
if (mode === 'update') {
  const source = data.programs.find(p => p.id === 'mext')!;
  source.name = 'Reviewed MEXT';
  source.summary = 'Ringkasan terbaru'; source.en.summary = 'Latest reviewed summary';
  source.cardSummary = 'Ringkasan kartu terbaru'; source.en.cardSummary = 'Latest reviewed card';
  source.note = 'Catatan sumber terakhir'; source.en.note = 'Last reviewed source note';
  data.countries.japan.name = 'Jepang terakhir'; data.countries.japan.en = 'Last Japan';
} else if (mode === 'retire') {
  data.programs = data.programs.filter(p => p.country !== 'japan');
  const ids = new Set(data.programs.map(p => p.id));
  data.calendar = data.calendar.filter(e => ids.has(e.programId));
  data.scholarshipSources = data.scholarshipSources.filter(s => ids.has(s.programId));
  data.universities = data.universities.filter(p => ids.has(p.id));
  data.universitySources.sources = data.universitySources.sources.filter(s => ids.has(s.id));
  delete (data.countries as Record<string, unknown>).japan;
} else if (mode !== 'restore') throw new Error('Expected update, retire or restore');
return data;
}
if (import.meta.main) await publish(process.argv[2] as PublicationMode);
