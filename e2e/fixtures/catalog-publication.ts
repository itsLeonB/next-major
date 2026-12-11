import { getPlatformProxy } from 'wrangler';
import { importOpportunity, reviewedCatalog } from '../../scripts/import-opportunity';

// Test data only. All publication writes still go through the real maintainer entrypoint.
const mode = process.argv[2];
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
const proxy = await getPlatformProxy<Env>({ persist: { path: '.wrangler/state/v3' } });
try { await importOpportunity(proxy.env.DB, data); }
finally { await proxy.dispose(); }
