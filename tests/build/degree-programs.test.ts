import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';

async function fixture(run: (source: string, output: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'degree-programs-'));
  try {
    const source = join(root, 'source');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await run(source, join(root, 'output'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('two awards share a Degree Program and two courses share one admission process, not new Plan targets', () =>
  fixture(async (source, output) => {
    await buildCatalog(source, output);
    const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
    expect(entries.map(({ id }: { id: string }) => id).sort()).toEqual([
      'example-college',
      'graduate-entry',
      'partner-college',
      'sample-data-award',
      'sample-field-award',
      'sample-joint-award',
    ]);
    const detail = (id: string) => Bun.file(join(output, 'v2', version, id + '.json')).json();
    for (const id of ['sample-data-award', 'sample-joint-award'])
      expect((await detail(id)).card.catalog.degreePrograms).toEqual(['data-msc']);
    expect((await detail('graduate-entry')).card.catalog.degreePrograms).toEqual([
      'data-msc',
      'software-msc',
    ]);
    expect(await detail('programs/data-msc')).toMatchObject({
      version,
      program: {
        id: 'data-msc',
        name: 'MSc Data Systems',
        level: 'S2',
        subjects: ['Data Science', 'Computer Science'],
        teachingLanguages: ['English'],
        studyLocations: ['uk', 'japan'],
        universities: [
          { id: 'example-college', name: 'Example College' },
          { id: 'partner-college', name: 'Partner College' },
        ],
        admissions: [{ id: 'graduate-entry', name: 'Sample graduate admissions' }],
        scholarships: [
          { id: 'sample-data-award', name: 'Sample Data Award' },
          { id: 'sample-joint-award', name: 'Sample Joint Award' },
        ],
      },
    });
    const broad = (await detail('sample-field-award')).card.catalog;
    expect(broad.eligibleFields).toEqual(['Data Science']);
    expect(broad.degreePrograms).toBeUndefined();
  }));

test('adding a course link preserves legacy Plan targets and Round references', () =>
  fixture(async (source, output) => {
    const award = join(source, 'scholarships/sample-data-award/opportunity.yaml');
    const linked = await Bun.file(award).text();
    await writeFile(award, linked.replace('degreePrograms: [data-msc]', ''));
    const round = join(source, 'scholarships/sample-data-award/rounds/2030.yaml');
    await Bun.write(
      round,
      'name: Autumn 2030\nofficialExistenceSources: [https://college.example/2030]\nverification: { status: unconfirmed, sourceUrls: [https://college.example/2030] }',
    );
    const publish = async () => {
      await buildCatalog(source, output);
      const { version } = await Bun.file(join(output, 'v2/discovery.json')).json();
      return Bun.file(join(output, 'v2', version, 'sample-data-award.json')).json();
    };
    const legacy = await publish();
    expect(legacy.card.catalog.degreePrograms).toBeUndefined();
    expect(legacy.card.catalog.rounds[0].id).toBe('2030');
    await writeFile(award, linked);
    const updated = await publish();
    expect(updated.card.id).toBe(legacy.card.id);
    expect(updated.card.catalog.rounds).toEqual(legacy.card.catalog.rounds);
    expect(updated.card.catalog.degreePrograms).toEqual(['data-msc']);
  }));

for (const id of ['data-msc', 'sample-data-award', 'example-college', 'manual-course']) {
  test('rejects duplicate or private Degree Program ID: ' + id, () =>
    fixture(async (source, output) => {
      await cp(join(source, 'programs/data-msc.yaml'), join(source, 'programs', id + '.yml'));
      await expect(buildCatalog(source, output)).rejects.toThrow(/Duplicate|Private/);
    }),
  );
}

for (const [path, before, after] of [
  ['programs/data-msc', 'partner-college', 'missing'],
  ['programs/data-msc', 'partner-college', 'example-college'],
  ['programs/data-msc', 'japan', 'unknown-country'],
  ['admissions/graduate-entry/opportunity', 'software-msc', 'data-msc'],
  ['admissions/graduate-entry/opportunity', 'software-msc', 'missing'],
  ['scholarships/sample-data-award/opportunity', 'data-msc', 'example-college'],
] as const)
  test('rejects invalid link without replacing publication: ' + path + ' → ' + after, () =>
    fixture(async (source, output) => {
      await buildCatalog(source, output);
      const index = join(output, 'v2/discovery.json');
      const original = await Bun.file(index).text();
      const file = join(source, path + '.yaml');
      await writeFile(file, (await Bun.file(file).text()).replace(before, after));
      await expect(buildCatalog(source, output)).rejects.toThrow(
        /Duplicate|University|country|Degree Program/,
      );
      expect(await Bun.file(index).text()).toBe(original);
    }),
  );
