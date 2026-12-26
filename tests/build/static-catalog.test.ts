import { expect, test } from 'bun:test';
import { cp, mkdtemp, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { roundSchedule } from '../../src/features/calendar/calendar-model';
import { calendarICS } from '../../src/features/calendar/calendar-download';
import type { ApplicationRound } from '../../src/features/catalog/yaml-source';

const provider = { name: 'Foreign, Commonwealth & Development Office', website: 'https://www.gov.uk/government/organisations/foreign-commonwealth-development-office', country: 'uk', verification: { status: 'confirmed', sourceUrls: ['https://www.chevening.org/scholarship/indonesia/'], officialSourceUrls: ['https://www.chevening.org/scholarship/indonesia/'] } };
const opportunity = { name: 'Chevening Scholarship', primaryProvider: 'fcdo', destinations: ['uk'], description: 'A fully funded one-year master’s degree in the UK.', website: 'https://www.chevening.org/scholarships/', levels: ['S2'], funding: 'Full funding', applicationMethod: 'separate-application', verification: { status: 'confirmed', sourceUrls: ['https://www.chevening.org/scholarships/'], officialSourceUrls: ['https://www.chevening.org/scholarships/'] } };

async function fixture(run: (source: string, output: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-yaml-'));
  const source = join(root, 'source');
  await mkdir(join(source, 'providers'), { recursive: true });
  await mkdir(join(source, 'scholarships/chevening'), { recursive: true });
  await writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify(provider));
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify(opportunity));
  try { await run(source, join(root, 'published')); } finally { await rm(root, { recursive: true, force: true }); }
}
async function build(source: string, output: string) {
  const process = Bun.spawn(['bun', resolve('scripts/build-catalog.ts'), source, output], { stdout: 'pipe', stderr: 'pipe' });
  return { code: await process.exited, stderr: await new Response(process.stderr).text() };
}
const roundsFixture = 'tests/fixtures/catalog-rounds';
async function publishRounds(source: string, output: string) {
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  const published = await files(output);
  expect(published['v1/discovery.json']).not.toContain('"rounds"');
  const { version } = JSON.parse(published['v1/discovery.json']!);
  return { version, rounds: (id: string) => JSON.parse(published[`v1/${version}/${id}.json`]!).card.catalog.rounds };
}

test('keeps historical Round terms and scoped IDs when a later Round changes', () => fixture(async (source, output) => {
  await cp('assets/catalog/scholarships/commonwealth-masters', join(source, 'scholarships/commonwealth-masters'), { recursive: true });
  await cp('assets/catalog/providers', join(source, 'providers'), { recursive: true });
  await cp('assets/catalog/admissions', join(source, 'admissions'), { recursive: true });
  await cp(roundsFixture, source, { recursive: true });
  const first = await publishRounds(source, output);
  expect(first.rounds('oxford-graduate')).toMatchObject([{ id: '2024', name: 'Sample 2024 admission', verification: { status: 'unconfirmed' } }]);
  const [past, later, rolling] = first.rounds('commonwealth-masters');
  expect(rolling).toMatchObject({ rolling: true, applicationWindow: { opens: { date: '2030-07-01', time: '09:00', timeZone: 'Asia/Tokyo' } },
    milestones: [{ name: 'Interviews', period: { start: '2030-07-02', end: '2030-07-05' } }, { name: 'Results', date: '2030-08' }] });
  expect(rolling.routes[0].milestones).toEqual([{ name: 'Orientation', date: '2031' }, { name: 'Final review', period: { start: '2030-09' } }, { name: 'Award ceremony' }]);
  expect(past).toMatchObject({ id: '2024', eligibility: 'Final-year students', funding: 'Tuition only', documents: ['Transcript', 'Reference letter'], selectionProcess: 'Panel review' });
  expect(past.verification).toMatchObject({ status: 'confirmed', lastCheckedAt: '2023-10-15', lastVerifiedAt: '2023-10-12' });
  expect(past.routes).toMatchObject([
    { id: 'embassy', requirements: 'Local endorsement', deadline: '2023-11-01', verification: { status: 'unconfirmed', officialSourceUrls: [], lastCheckedAt: '2023-10-16' } },
    { id: 'university', requirements: 'Supervisor approval', deadline: '2023-12-10', verification: { status: 'conflicting', lastCheckedAt: '2023-11-22', lastVerifiedAt: '2023-11-10',
      conflicts: [{ previousValue: '2023-12-10', claims: [{ value: '2023-12-11' }, { value: '2023-12-14' }] }] } },
  ]);
  expect(past.routes[0].verification.lastVerifiedAt).toBeUndefined();
  expect(later).toMatchObject({ id: '2025', verification: { status: 'conflicting', conflicts: [{ previousValue: 'Travel grant' }, { previousValue: false }, { previousValue: ['Passport', 'Transcript'] }] } });
  expect(later.applicationWindow).toBeUndefined();
  const path = join(source, 'scholarships/commonwealth-masters/rounds/2025.yaml');
  await writeFile(path, (await readFile(path, 'utf8')) + 'eligibility: Graduates\nselectionProcess: Interview\n');
  const updated = await publishRounds(source, output);
  expect(updated.version).not.toBe(first.version);
  expect(updated.rounds('commonwealth-masters')[0]).toEqual(past);
  expect(updated.rounds('commonwealth-masters')[1].eligibility).toBe('Graduates');
}));

test('built Catalog Milestone UIDs survive reordering and date corrections across scoped exports', () => fixture(async (source, output) => {
  await cp('assets/catalog/scholarships/commonwealth-masters', join(source, 'scholarships/commonwealth-masters'), { recursive: true });
  await cp('assets/catalog/providers', join(source, 'providers'), { recursive: true });
  await cp('assets/catalog/admissions', join(source, 'admissions'), { recursive: true });
  await cp(roundsFixture, source, { recursive: true });
  const path = join(source, 'scholarships/commonwealth-masters/rounds/2030.yaml');
  const record = parse(await readFile(path, 'utf8'));
  const longName = '面接 🌸 / _ ; '.repeat(100);
  record.milestones.push({ name: longName, date: '2030-07-06' });
  record.routes.push(...['first', 'second'].map(id => ({ id, name: id, verification: record.verification,
    milestones: [{ name: 'Interviews', date: '2030-07-07' }] })));
  await writeFile(path, JSON.stringify(record));
  await writeFile(join(source, 'scholarships/commonwealth-masters/rounds/2031.yaml'), JSON.stringify({ ...record, name: 'Another Round' }));
  await cp(join(source, 'scholarships/commonwealth-masters'), join(source, 'scholarships/another-award'), { recursive: true });
  const exported = async () => {
    const published = await publishRounds(source, output);
    const rows = ['commonwealth-masters', 'another-award'].flatMap(id =>
      (published.rounds(id) as ApplicationRound[]).flatMap(round => roundSchedule(round).events.map(event => ({
        ...event, id: `catalog_${id}_${round.id}_${event.key}`, kind: 'official' as const, opportunity: { name: id },
      }))));
    const text = calendarICS(rows).replace(/\r\n[ \t]/g, '');
    const entries = text.split('BEGIN:VEVENT\r\n').slice(1);
    expect(entries).toHaveLength(rows.length);
    const uids = entries.map(entry => entry.match(/^UID:(.+)$/m)![1]);
    expect(new Set(uids).size).toBe(rows.length);
    expect(text).toContain('DTSTART;VALUE=DATE:20300706');
    expect(text).not.toContain('Results');
    return Object.fromEntries(entries.map(entry => [entry.match(/^SUMMARY:(.+)$/m)![1] + entry.match(/^DESCRIPTION:([^\\\r]+)/m)![1], entry.match(/^UID:(.+)$/m)![1]]));
  };
  const first = await exported();
  record.milestones.reverse();
  await writeFile(path, JSON.stringify(record));
  expect(await exported()).toEqual(first);
  record.milestones.find((item: { name: string }) => item.name === 'Interviews').period = { start: '2030-07-03', end: '2030-07-05' };
  await writeFile(path, JSON.stringify(record));
  expect(await exported()).toEqual(first);
}));

test('rejects duplicate, unannounced or invalid Rounds without replacing the last publication', () => fixture(async (source, output) => {
  const path = join(source, 'scholarships/chevening/rounds');
  await mkdir(path);
  const round = { name: 'Award', officialExistenceSources: ['https://provider.example/announcement'], verification: provider.verification };
  const route = { id: 'embassy', name: 'Embassy', verification: provider.verification };
  await writeFile(join(path, 'award.yaml'), JSON.stringify(round));
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  for (const [file, record] of [
    ['award.yml', round],
    ['other.yaml', { ...round, milestones: [{ name: 'Review', period: { start: '2027', end: '2026-11' } }] }],
    ['other.yaml', { ...round, milestones: [{ name: 'Review', date: { date: '2026-02-29' } }] }],
    ['other.yaml', { ...round, routes: [{ ...route, milestones: [{ name: 'Interview', date: { date: '2026-03-08', time: '02:30', timeZone: 'America/New_York' } }] }] }],
    ['other.yaml', { ...round, studyIntake: { date: '2026', timeZone: 'Invalid/Zone' } }],
    ['other.yaml', { ...round, studyIntake: { date: '2026', timeZone: '2026-09-01T12:00+01:00' } }],
    ['other.yaml', { ...round, routes: [{ ...route, opens: '2026-08', deadline: '2026-07' }] }],
    ['other.yaml', { ...round, applicationWindow: {
      opens: { date: '2026-07-01', time: '08:00', timeZone: 'UTC' }, closes: { date: '2026-07-01', time: '12:00', timeZone: 'Asia/Tokyo' },
    } }],
    ...[undefined, []].map(officialExistenceSources => ['other.yaml', { ...round, officialExistenceSources,
      verification: { status: 'conflicting', sourceUrls: [provider.website, opportunity.website], officialSourceUrls: [provider.website, opportunity.website] },
    }] as const),
    ['other.yaml', { ...round, officialExistenceSources: undefined }],
    ['other.yaml', { ...round, officialExistenceSources: [] }],
    ['other.yaml', { ...round, milestones: [{ name: 'Review', date: '2030-07-02' }, { name: ' Review ', date: '2030-07-03' }] }],
    ['other.yaml', { ...round, routes: [{ ...route, milestones: [{ name: 'Review' }, { name: 'Review', date: '2030-07-03' }] }] }],
    ['other.yaml', { ...round, studentNotes: 'PRIVATE_SENTINEL' }],
    ['other.yaml', { ...round, routes: [{ ...route, studentNotes: 'PRIVATE_SENTINEL' }] }],
    ['other.yaml', { ...round, routes: [route, route] }],
    ['other.yaml', { ...round, routes: [{ ...route, deadline: '2023-02-29' }] }],
    ['other.yaml', { ...round, applicationWindow: { opens: '2024-02', closes: '2024-01-31' } }],
  ] as const) {
    await writeFile(join(path, file), JSON.stringify(record));
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
    await rm(join(path, file));
  }
}), 30_000);

async function files(root: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (entry.isDirectory()) for (const [path, text] of Object.entries(await files(join(root, entry.name)))) result[entry.name + '/' + path] = text;
    else result[entry.name] = await readFile(join(root, entry.name), 'utf8');
  }
  return result;
}

test('publishes a separate Provider and stable directory ID with matching discovery/detail versions, repeatably', () => fixture(async (source, output) => {
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  const first = await files(output);
  const index = JSON.parse(first['v1/discovery.json']!);
  expect(index.schemaVersion).toBe(1);
  expect(index.entries.map((entry: { id: string }) => entry.id)).toEqual(['chevening']);
  const entry = index.entries[0];
  expect(entry.card.name).toBe('Chevening Scholarship');
  expect(entry.card.requirements).toEqual([]);
  const detail = JSON.parse(first[entry.detailPath.replace('/assets/catalog/', '')]!);
  expect(detail.version).toBe(index.version);
  expect(detail.opportunity.id).toBe('chevening');
  expect(detail.opportunity.primaryProvider).toBe('fcdo');
  expect(detail.providers[0].website).toBe(provider.website);
  expect(detail.opportunity.verification.sourceUrls).toEqual(opportunity.verification.sourceUrls);
  await writeFile(join(source, 'research-history.json'), '{"privateStudentNote":"PRIVATE_SENTINEL"}');
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  expect(await files(output)).toEqual(first);
  expect(JSON.stringify(first)).not.toContain('PRIVATE_SENTINEL');
}));

for (const [name, change] of [
  ['missing name', (value: Record<string, unknown>) => { delete value.name; }],
  ['missing description', (value: Record<string, unknown>) => { delete value.description; }],
  ['missing countries', (value: Record<string, unknown>) => { value.destinations = []; }],
  ['unknown country', (value: Record<string, unknown>) => { value.destinations = ['not-a-country']; }],
  ['inherited country key', (value: Record<string, unknown>) => { value.destinations = ['constructor']; }],
  ['missing evidence', (value: Record<string, unknown>) => { value.verification = { status: 'confirmed', sourceUrls: [] }; }],
  ['private data', (value: Record<string, unknown>) => { value.studentNotes = 'PRIVATE_SENTINEL'; }],
  ['research history', (value: Record<string, unknown>) => { value.researchHistory = ['PRIVATE_SENTINEL']; }],
  ['unresolved Provider', (value: Record<string, unknown>) => { value.primaryProvider = 'missing'; }],
  ['unresolved additional Provider', (value: Record<string, unknown>) => { value.additionalProviders = ['missing']; }],
  ['duplicate references', (value: Record<string, unknown>) => { value.additionalProviders = ['fcdo']; }],
] as const) test(`blocks ${name} before replacing a usable publication`, () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  const invalid: Record<string, unknown> = structuredClone(opportunity);
  change(invalid);
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify(invalid));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

for (const duplicate of ['providers/fcdo.yml', 'scholarships/chevening/opportunity.yml']) test(`blocks duplicate IDs in ${duplicate}`, () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await writeFile(join(source, duplicate), JSON.stringify(duplicate.startsWith('providers') ? provider : opportunity));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('blocks private Opportunity IDs before replacing a usable publication', () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await rename(join(source, 'scholarships/chevening'), join(source, 'scholarships/manual-test'));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('blocks duplicate YAML keys before replacing a usable publication', () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  const duplicate = JSON.stringify(opportunity).replace('{', '{"primaryProvider":"absent",');
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), duplicate);
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('conflicting evidence needs two distinct source URLs', () => fixture(async (source, output) => {
  const path = join(source, 'scholarships/chevening/opportunity.yaml');
  const publish = async (sourceUrls: string[]) => {
    await writeFile(path, JSON.stringify({ ...opportunity, verification: { status: 'conflicting', sourceUrls, officialSourceUrls: sourceUrls } }));
    return build(source, output);
  };
  const distinct = ['https://www.CHEVENING.org:443', opportunity.website];
  expect((await publish(distinct)).code).toBe(0);
  const previous = await files(output);
  const [entry] = JSON.parse(previous['v1/discovery.json']!).entries;
  const detail = JSON.parse(previous[entry.detailPath.replace('/assets/catalog/', '')]!);
  expect(detail.opportunity.verification.sourceUrls).toEqual(distinct);
  for (const sourceUrls of [[opportunity.website], [opportunity.website, opportunity.website],
    ['https://example.org', 'https://example.org/'], ['https://example.org/', 'https://EXAMPLE.org:443/']]) {
    expect((await publish(sourceUrls)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }
}));

test('never confirms an Opportunity from its Provider or secondary evidence', () => fixture(async (source, output) => {
  const path = join(source, 'scholarships/chevening/opportunity.yaml');
  const verification = { status: 'unconfirmed', sourceUrls: ['https://example.org/scholarships'] };
  await writeFile(path, JSON.stringify({ ...opportunity, verification }));
  expect((await build(source, output)).code).toBe(0);
  const published = await files(output);
  const [entry] = JSON.parse(published['v1/discovery.json']!).entries;
  const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
  expect(entry.card.catalogSummary.verificationStatus).toBe('unconfirmed');
  expect(detail.card.catalog.verification.status).toBe('unconfirmed');
  expect(detail.card.catalog.verification.officialSourceUrls).toEqual([]);
  expect(detail.providers[0].verification.status).toBe('confirmed');
  await writeFile(path, JSON.stringify({ ...opportunity, verification: { ...verification, status: 'confirmed' } }));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(published);
}));

test('publishes typed retained facts only when their content matches the owning record', () => fixture(async (source, output) => {
  const urls = ['https://a.example/', 'https://b.example/'];
  const disputed = (field: string, previousValue: unknown, actual: unknown, alternative: unknown) => ({ status: 'conflicting', sourceUrls: urls, officialSourceUrls: urls,
    conflicts: [{ field, previousValue, claims: [{ sourceUrl: urls[0], value: actual }, { sourceUrl: urls[1], value: alternative }] }] });
  const dir = join(source, 'scholarships/chevening/rounds');
  await mkdir(dir);
  const ranking = { system: 'qs', rank: '10', rankNumber: 10, year: 2030, source: urls[0] };
  const university = { rankings: [ranking] }, changed = { rankings: [{ ...ranking, rankNumber: 11 }] };
  const writeProvider = (prior: unknown) => writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify({ ...provider, university,
    verification: disputed('university', prior, university, changed) }));
  await writeProvider(changed);
  expect((await build(source, output)).code).not.toBe(0);
  await writeProvider(university);
  const round = { name: 'Award', officialExistenceSources: urls };
  for (const [field, actual, other] of [
    ['rolling', true, false], ['documents', ['Passport', 'Transcript'], ['Transcript', 'Passport']],
    ['applicationWindow', { opens: '2030' }, { opens: '2030-01' }],
    ['milestones', [{ name: 'Review', date: '2030' }], [{ name: 'Review', date: '2031' }]],
  ] as const) {
    const write = (previous: unknown) => writeFile(join(dir, 'award.yaml'), JSON.stringify({ ...round, [field]: actual, verification: disputed(field, previous, actual, other) }));
    await write(actual);
    expect((await publishRounds(source, output)).rounds('chevening')[0].verification.conflicts[0].previousValue).toEqual(actual);
    if (field === 'applicationWindow' || field === 'milestones') {
      const equivalent = field === 'applicationWindow' ? { opens: { date: '2030' } } : [{ name: 'Review', date: { date: '2030' } }];
      await write(equivalent);
      expect((await publishRounds(source, output)).rounds('chevening')[0].verification.conflicts[0].previousValue).toEqual(equivalent);
    }
    await write(other);
    expect((await build(source, output)).code).not.toBe(0);
    await write(String(actual));
    expect((await build(source, output)).code).not.toBe(0);
  }
  const documents = ['Passport'];
  await writeFile(join(dir, 'award.yaml'), JSON.stringify({ ...round, documents,
    verification: disputed('documents', documents, documents, documents) }));
  expect((await build(source, output)).code).not.toBe(0);
}));

test('requires conflicting claims to match the disputed field even without a prior fact', () => fixture(async (source, output) => {
  const urls = ['https://a.example/', 'https://b.example/'];
  const dir = join(source, 'scholarships/chevening/rounds');
  await mkdir(dir);
  const write = (field: string, first: unknown, second: unknown) => writeFile(join(dir, 'award.yaml'), JSON.stringify({
    name: 'Award', officialExistenceSources: urls, rolling: false,
    verification: { status: 'conflicting', sourceUrls: urls, officialSourceUrls: urls,
      conflicts: [{ field, claims: [{ sourceUrl: urls[0], value: first }, { sourceUrl: urls[1], value: second }] }] },
  }));
  await write('rolling', false, true);
  const published = await publishRounds(source, output);
  expect(published.rounds('chevening')[0].rolling).toBe(false);
  const day = '2030-07-04';
  const timed = { date: day, time: '09:00', timeZone: 'Asia/Tokyo' };
  for (const other of ['2030-07', '2030-07-05', timed]) {
    await write('applicationWindow.closes', day, other);
    expect((await build(source, output)).code).toBe(0);
  }
  await write('studyIntake', timed, { ...timed, timeZone: 'UTC' });
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  for (const [field, first, second] of [
    ['applicationWindow.closes', day, { date: day }], ['studyIntake', '2030', { date: '2030' }],
    ['applicationWindow', { closes: day }, { closes: { date: day } }],
    ['milestones', [{ name: 'Review', date: day }], [{ name: 'Review', date: { date: day } }]],
    ['milestones', [{ name: 'Review', period: { start: day } }], [{ name: 'Review', period: { start: { date: day } } }]],
    ['rolling', false, 'false'], ['documents', ['Passport'], 'Transcript'],
    ['studyIntake', '2030', 'not a date'], ['constructor', 'A', 'B'], ['deadline', '2030', '2031'],
  ] as const) {
    await write(field, first, second);
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }
}));

const clockDate = (time: string) => ({ date: '2030-07-04', time, timeZone: 'Asia/Tokyo' });
const clockFactCases: [string, string, (time: string) => unknown][] = [
  ['Round intake', 'studyIntake', clockDate],
  ['Round window opening', 'applicationWindow.opens', clockDate],
  ['Round window closing', 'applicationWindow.closes', clockDate],
  ['Round window', 'applicationWindow', time => ({ opens: clockDate(time) })],
  ['Round milestone', 'milestones', time => [{ name: 'Review', date: clockDate(time) }]],
  ['Round milestone period', 'milestones', time => [{ name: 'Review', period: { start: clockDate(time) } }]],
  ['Route opening', 'opens', clockDate],
  ['Route deadline', 'deadline', clockDate],
  ['Route milestone', 'milestones', time => [{ name: 'Review', date: clockDate(time) }]],
  ['Route milestone period', 'milestones', time => [{ name: 'Review', period: { end: clockDate(time) } }]],
];
for (const [name, field, fact] of clockFactCases) {
  test(`rejects clock-equivalent ${name} claims without replacing the publication`, () => fixture(async (source, output) => {
    const urls = ['https://a.example/', 'https://b.example/'];
    const dir = join(source, 'scholarships/chevening/rounds');
    await mkdir(dir);
    const write = (second: string) => {
      const verification = { status: 'conflicting', sourceUrls: urls, officialSourceUrls: urls,
        conflicts: [{ field, claims: [{ sourceUrl: urls[0], value: fact('09:00') }, { sourceUrl: urls[1], value: fact(second) }] }] };
      const round = { name: 'Award', officialExistenceSources: urls, verification: provider.verification };
      return writeFile(join(dir, 'award.yaml'), JSON.stringify(name.startsWith('Route')
        ? { ...round, routes: [{ id: 'direct', name: 'Direct', verification }] } : { ...round, verification }));
    };
    await write('09:00:01');
    expect((await build(source, output)).code).toBe(0);
    const previous = await files(output);
    await write('09:00:00');
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
  }));

  test(`retains clock-equivalent ${name} facts with original published spelling`, () => fixture(async (source, output) => {
    const urls = ['https://a.example/', 'https://b.example/'];
    const dir = join(source, 'scholarships/chevening/rounds');
    await mkdir(dir);
    for (const [current, prior] of [['09:00', '09:00:00'], ['09:00:00', '09:00'], ['09:00:01', '09:00:01']]) {
      const verification = { status: 'conflicting', sourceUrls: urls, officialSourceUrls: urls,
        conflicts: [{ field, previousValue: fact(prior!), claims: [{ sourceUrl: urls[0], value: fact('09:00') }, { sourceUrl: urls[1], value: fact('09:00:01') }] }] };
      const owner = field.startsWith('applicationWindow.') ? { applicationWindow: { [field.split('.')[1]!]: fact(current!) } } : { [field]: fact(current!) };
      const round = { name: 'Award', officialExistenceSources: urls, verification: provider.verification };
      const record = name.startsWith('Route') ? { ...round, routes: [{ id: 'direct', name: 'Direct', ...owner, verification }] } : { ...round, ...owner, verification };
      await writeFile(join(dir, 'award.yaml'), JSON.stringify(record));
      expect((await publishRounds(source, output)).rounds('chevening')[0]).toMatchObject(record);
      const previous = await files(output);
      const invalid = { ...verification, conflicts: [{ ...verification.conflicts[0], previousValue: fact('09:00:02') }] };
      await writeFile(join(dir, 'award.yaml'), JSON.stringify(name.startsWith('Route')
        ? { ...record, routes: [{ id: 'direct', name: 'Direct', ...owner, verification: invalid }] } : { ...record, verification: invalid }));
      expect((await build(source, output)).code).not.toBe(0);
      expect(await files(output)).toEqual(previous);
    }
  }));
}

test('publishes retained Round and Route dates only at their original precision, time and zone', () => fixture(async (source, output) => {
  const urls = ['https://a.example/', 'https://b.example/'];
  const claims = urls.map((sourceUrl, i) => ({ sourceUrl, value: i ? '2030-07-04' : '2030-07-05' }));
  const disputed = (field: string, previousValue: unknown) => ({ status: 'conflicting', sourceUrls: urls, officialSourceUrls: urls,
    conflicts: [{ field, previousValue, claims }] });
  const opens = { date: '2030-06' }, closes = '2030-07-02';
  const deadline = { date: '2030-07-03', time: '09:00', timeZone: 'Asia/Tokyo' };
  const route = { id: 'direct', name: 'Direct', deadline, verification: disputed('Deadline', deadline) };
  const round = { name: 'Award', officialExistenceSources: urls, applicationWindow: { opens, closes },
    verification: disputed('applicationWindow.closes', closes), routes: [route,
      { id: 'local', name: 'Local', deadline: { date: deadline.date }, verification: disputed('deadline', deadline.date) }] };
  const dir = join(source, 'scholarships/chevening/rounds');
  await mkdir(dir);
  const write = (value: unknown) => writeFile(join(dir, 'award.yaml'), JSON.stringify(value));
  await write(round);
  expect((await publishRounds(source, output)).rounds('chevening')[0]).toMatchObject(round);
  await write({ ...round, verification: disputed('applicationWindow.opens', opens) });
  expect((await build(source, output)).code).toBe(0);
  for (const prior of [deadline.date, { ...deadline, time: '10:00' }, { ...deadline, timeZone: 'UTC' }]) {
    await write({ ...round, routes: [{ ...route, verification: disputed('deadline', prior) }] });
    expect((await build(source, output)).code).not.toBe(0);
  }
  for (const field of ['applicationWindow.opens', 'applicationWindow.closes', 'applicationWindow.constructor']) {
    await write({ ...round, verification: disputed(field, '2030-06-01') });
    expect((await build(source, output)).code).not.toBe(0);
  }
}));

test('blocks replacement of retained facts on Providers, Opportunities, Rounds and Routes', () => fixture(async (source, output) => {
  const urls = ['https://a.example/', 'https://b.example/'];
  const disputed = (field: string, previousValue: string) => ({ status: 'conflicting', sourceUrls: urls, officialSourceUrls: urls,
    conflicts: [{ field, previousValue, claims: urls.map((sourceUrl, i) => ({ sourceUrl, value: i ? 'New' : 'Other' })) }] });
  const round = { name: 'Award', officialExistenceSources: urls, verification: provider.verification };
  const rounds = 'scholarships/chevening/rounds';
  await mkdir(join(source, rounds));
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  for (const [file, record] of [
    ['providers/fcdo.yaml', { ...provider, verification: disputed('name', 'Former name') }],
    ['scholarships/chevening/opportunity.yaml', { ...opportunity, verification: disputed('funding', 'Tuition') }],
    ['scholarships/chevening/opportunity.yaml', { ...opportunity, verification: disputed('levels', 'S2') }],
    ['scholarships/chevening/opportunity.yaml', { ...opportunity, verification: disputed('verification.status', 'conflicting') }],
    ['scholarships/chevening/opportunity.yaml', { ...opportunity, verification: disputed('__proto__', 'unsafe') }],
    [rounds + '/award.yaml', { ...round, funding: 'New', verification: disputed('Funding', 'Travel grant') }],
    [rounds + '/award.yaml', { ...round, routes: [{ id: 'university', name: 'University', deadline: '2023-12-14', verification: disputed('Deadline', '2023-12-10') }] }],
  ] as const) {
    const path = join(source, file);
    await writeFile(path, JSON.stringify(record));
    expect((await build(source, output)).code).not.toBe(0);
    expect(await files(output)).toEqual(previous);
    if (file.startsWith(rounds)) await rm(path);
    else await writeFile(path, JSON.stringify(file.startsWith('providers') ? provider : opportunity));
  }
}));

test('publishes conflicting claims and the retained prior fact without choosing a source', () => fixture(async (source, output) => {
  const sourceUrls = ['https://www.chevening.org/scholarships/', 'https://www.chevening.org/scholarship/indonesia/'];
  const conflicts = [{ field: 'funding', previousValue: 'Full funding', claims: [
    { sourceUrl: sourceUrls[0], value: 'Full funding' }, { sourceUrl: sourceUrls[1], value: 'Partial funding' },
  ] }];
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify({ ...opportunity,
    verification: { status: 'conflicting', sourceUrls, officialSourceUrls: sourceUrls, conflicts,
      lastCheckedAt: '2026-12-24', lastVerifiedAt: '2020-01-01' },
  }));
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  const published = await files(output);
  const [entry] = JSON.parse(published['v1/discovery.json']!).entries;
  const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
  expect(detail.card.funding).toBe('Full funding');
  expect(detail.card.catalog.verification.conflicts).toEqual(conflicts);
  expect(detail.card.catalog.verification.lastVerifiedAt).toBe('2020-01-01');
}));

test('publishes unchanged, failed and successful checks separately from old official verification', () => fixture(async (source, output) => {
  for (const [lastCheckOutcome, lastCheckedAt, lastVerifiedAt] of [
    ['unchanged', '2026-12-20', '2020-01-01'],
    ['failed', '2026-12-21', '2020-01-01'],
    ['verified', '2026-12-22', '2026-12-22'],
  ]) {
    await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify({ ...opportunity,
      verification: { ...opportunity.verification, lastCheckOutcome, lastCheckedAt, lastVerifiedAt },
    }));
    expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
    const published = await files(output);
    const [entry] = JSON.parse(published['v1/discovery.json']!).entries;
    const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(detail.card.funding).toBe('Full funding');
    expect(detail.card.catalog.verification).toMatchObject({ status: 'confirmed', lastCheckOutcome, lastCheckedAt, lastVerifiedAt });
    expect(detail.providers[0].verification.lastCheckedAt).toBeUndefined();
  }
}));

for (const [name, evidence] of [
  ['conflict without two official sources', { status: 'conflicting', sourceUrls: ['https://a.example/', 'https://b.example/'], officialSourceUrls: ['https://a.example/'] }],
  ['official link not cited', { ...opportunity.verification, officialSourceUrls: ['https://other.example/'] }],
  ['verification after check', { ...opportunity.verification, lastCheckedAt: '2026-12-20', lastVerifiedAt: '2026-12-21' }],
  ['verification without check', { ...opportunity.verification, lastVerifiedAt: '2026-12-20' }],
  ['check outcome without date', { ...opportunity.verification, lastCheckOutcome: 'failed' }],
  ['successful check without matching verification', { ...opportunity.verification, lastCheckOutcome: 'verified', lastCheckedAt: '2026-12-20', lastVerifiedAt: '2020-01-01' }],
  ['conflict outcome with confirmed facts', { ...opportunity.verification, lastCheckOutcome: 'conflicting', lastCheckedAt: '2026-12-20' }],
  ['secondary conflict claims', { status: 'conflicting', sourceUrls: ['https://a.example/', 'https://b.example/', 'https://c.example/', 'https://d.example/'], officialSourceUrls: ['https://a.example/', 'https://b.example/'], conflicts: [{ field: 'funding', claims: [{ sourceUrl: 'https://c.example/', value: 'Full' }, { sourceUrl: 'https://d.example/', value: 'Partial' }] }] }],
  ['uncited conflict claim', { status: 'conflicting', sourceUrls: ['https://a.example/', 'https://b.example/'], officialSourceUrls: ['https://a.example/', 'https://b.example/'], conflicts: [{ field: 'funding', claims: [{ sourceUrl: 'https://a.example/', value: 'Full' }, { sourceUrl: 'https://c.example/', value: 'Partial' }] }] }],
  ['identical conflict claims', { status: 'conflicting', sourceUrls: ['https://a.example/', 'https://b.example/'], officialSourceUrls: ['https://a.example/', 'https://b.example/'], conflicts: [{ field: 'funding', claims: [{ sourceUrl: 'https://a.example/', value: 'Full' }, { sourceUrl: 'https://b.example/', value: 'Full' }] }] }],
  ['conflict claims with confirmed status', { ...opportunity.verification, conflicts: [{ field: 'funding', claims: [{ sourceUrl: opportunity.website, value: 'Full' }, { sourceUrl: 'https://b.example/', value: 'Partial' }] }] }],
] as const) test(`blocks invalid evidence: ${name}`, () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify({ ...opportunity, verification: evidence }));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('publishes a standalone University without inventing admissions, even without Scholarships', () => fixture(async (source, output) => {
  await rm(join(source, 'scholarships'), { recursive: true });
  await mkdir(join(source, 'scholarships'));
  await writeFile(join(source, 'providers/example-university.yaml'), JSON.stringify({
    name: 'Example University', website: 'https://example.edu/', logo: 'oxford.png', country: 'uk',
    description: 'A university in Example City.', verification: provider.verification,
    university: { city: 'Example City', rankings: [{ system: 'qs', rank: '4', rankNumber: 4, year: 2027, source: 'https://example.edu/ranking' }] },
  }));
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  const published = await files(output);
  const index = JSON.parse(published['v1/discovery.json']!);
  expect(index.entries.map((entry: { id: string }) => entry.id)).toEqual(['example-university']);
  const detail = JSON.parse(published[index.entries[0].detailPath.replace('/assets/catalog/', '')]!);
  expect(detail.provider.id).toBe('example-university');
  expect(detail.opportunity).toBeUndefined();
  expect(detail.card).toMatchObject({ type: 'university', city: 'Example City', qsRank: '4', levels: [], requirements: [], url: 'https://example.edu/' });
  expect(detail.card.catalog.applicationMethod).toBeUndefined();
  expect(detail.card.funding).toBe('');
}));

test('rebuilds every listing when a shared primary or additional Provider changes', () => fixture(async (source, output) => {
  await writeFile(join(source, 'providers/partner.yaml'), JSON.stringify({ ...provider, name: 'Partner' }));
  await mkdir(join(source, 'scholarships/second'));
  await writeFile(join(source, 'scholarships/second/opportunity.yaml'), JSON.stringify({ ...opportunity, name: 'Second Scholarship', primaryProvider: 'partner', additionalProviders: ['fcdo'] }));
  expect((await build(source, output)).code).toBe(0);
  const first = await files(output);
  await writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify({ ...provider, name: 'Updated shared Provider', website: 'https://example.org/', description: 'Shared description', logo: 'oxford.png' }));
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  const published = await files(output);
  const index = JSON.parse(published['v1/discovery.json']!);
  expect(index.version).not.toBe(JSON.parse(first['v1/discovery.json']!).version);
  expect(index.entries).toHaveLength(2);
  for (const entry of index.entries) {
    expect(entry.card.provider).toContain('Updated shared Provider');
    const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
    expect(detail.providers.find((value: { id: string }) => value.id === 'fcdo')).toMatchObject({ name: 'Updated shared Provider', website: 'https://example.org/', description: 'Shared description', logo: 'oxford.png' });
  }
}));

test('publishes a University with only a name, official website, type and evidence', () => fixture(async (source, output) => {
  await writeFile(join(source, 'providers/minimal.yaml'), JSON.stringify({ name: 'Minimal University', website: 'https://example.edu/', university: {}, verification: provider.verification }));
  expect((await build(source, output)).code).toBe(0);
  const published = await files(output);
  const entry = JSON.parse(published['v1/discovery.json']!).entries.find((value: { id: string }) => value.id === 'minimal');
  expect(entry.card).toMatchObject({ name: 'Minimal University', type: 'university', country: '', levels: [], summary: '' });
}));

for (const [name, change] of [
  ['private Provider ID', async (source: string) => { await rename(join(source, 'providers/fcdo.yaml'), join(source, 'providers/manual-fcdo.yaml')); }],
  ['Provider/Opportunity ID collision', async (source: string) => { await writeFile(join(source, 'providers/chevening.yaml'), JSON.stringify({ ...provider, university: {} })); }],
  ['invalid Provider country', async (source: string) => { await writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify({ ...provider, country: 'unknown' })); }],
  ['missing Provider logo', async (source: string) => { await writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify({ ...provider, logo: 'nonexistent-logo.png' })); }],
] as const) test(`blocks ${name} before replacing a usable publication`, () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await change(source);
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('blocks a Provider without an official website', () => fixture(async (source, output) => {
  await writeFile(join(source, 'providers/fcdo.yaml'), JSON.stringify({ ...provider, website: '' }));
  expect((await build(source, output)).code).not.toBe(0);
}));


for (const applicationMethod of ['separate-application', 'automatic-consideration', 'nomination', 'unknown']) test(`publishes the explicit funding method: ${applicationMethod}`, () => fixture(async (source, output) => {
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify({ ...opportunity, applicationMethod }));
  expect((await build(source, output)).code).toBe(0);
  const published = await files(output);
  const [entry] = JSON.parse(published['v1/discovery.json']!).entries;
  expect(entry.card.catalogSummary.applicationMethod).toBe(applicationMethod);
  const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
  expect(detail.opportunity.applicationMethod).toBe(applicationMethod);
}));

test('rejects admissions with a non-University primary Provider before replacing the release', () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await mkdir(join(source, 'admissions/graduate'), { recursive: true });
  const { funding: _funding, applicationMethod: _method, ...admission } = opportunity;
  await writeFile(join(source, 'admissions/graduate/opportunity.yaml'), JSON.stringify(admission));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('rejects identities shared between admissions and scholarships', () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await writeFile(join(source, 'providers/university.yaml'), JSON.stringify({ ...provider, university: {} }));
  await mkdir(join(source, 'admissions/chevening'), { recursive: true });
  const { funding: _funding, applicationMethod: _method, ...admission } = opportunity;
  await writeFile(join(source, 'admissions/chevening/opportunity.yaml'), JSON.stringify({ ...admission, primaryProvider: 'university' }));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

for (const [field, id] of [
  ['eligibleUniversities', 'fcdo'], ['eligibleUniversities', 'chevening'], ['eligibleUniversities', 'missing'],
  ['relatedAdmissions', 'fcdo'], ['relatedAdmissions', 'chevening'], ['relatedAdmissions', 'missing'],
] as const) test(`blocks wrong or dangling ${field}: ${id} without replacing the release`, () => fixture(async (source, output) => {
  expect((await build(source, output)).code).toBe(0);
  const previous = await files(output);
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify({ ...opportunity, [field]: [id] }));
  expect((await build(source, output)).code).not.toBe(0);
  expect(await files(output)).toEqual(previous);
}));

test('publishes admission processes and linked automatic funding as distinct Opportunities without Rounds', () => fixture(async (source, output) => {
  await writeFile(join(source, 'providers/university.yaml'), JSON.stringify({ ...provider, name: 'University', country: 'uk', university: {} }));
  await mkdir(join(source, 'admissions/graduate'), { recursive: true });
  const { funding: _funding, applicationMethod: _method, ...common } = opportunity;
  const admission = { ...common, name: 'Graduate admissions', primaryProvider: 'university', destinations: ['uk', 'japan'] };
  await writeFile(join(source, 'admissions/graduate/opportunity.yaml'), JSON.stringify(admission));
  await writeFile(join(source, 'scholarships/chevening/opportunity.yaml'), JSON.stringify({ ...opportunity, primaryProvider: 'university', applicationMethod: 'automatic-consideration', eligibleUniversities: ['university'], relatedAdmissions: ['graduate'], eligibleNationalities: ['indonesia'] }));
  expect(await build(source, output)).toEqual({ code: 0, stderr: '' });
  const published = await files(output);
  const index = JSON.parse(published['v1/discovery.json']!);
  expect(index.entries.map((entry: { id: string }) => entry.id).sort()).toEqual(['chevening', 'graduate', 'university']);
  const admissionEntry = index.entries.find((entry: { id: string }) => entry.id === 'graduate');
  expect(admissionEntry.card.catalogSummary).toMatchObject({ kind: 'admission', destinations: ['uk', 'japan'], providerCountries: ['uk'], destinationsComplete: false });
  const entry = index.entries.find((entry: { id: string }) => entry.id === 'chevening');
  const detail = JSON.parse(published[entry.detailPath.replace('/assets/catalog/', '')]!);
  expect(detail.card.catalog.eligibleUniversities).toEqual([{ id: 'university', name: 'University' }]);
  expect(detail.card.catalog.relatedAdmissions).toEqual([{ id: 'graduate', name: 'Graduate admissions' }]);
  expect(detail.card.catalogSummary).toMatchObject({ applicationMethod: 'automatic-consideration', eligibleNationalities: ['indonesia'] });
  expect(detail.opportunity.rounds).toBeUndefined();
}));
