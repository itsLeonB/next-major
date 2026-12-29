import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';
import { parse, stringify } from 'yaml';

async function fixture(run: (source: string, output: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'study-matches-'));
  try {
    const source = join(root, 'source');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/study-matches', source, { recursive: true });
    const output = join(root, 'output');
    await buildCatalog(source, output);
    await run(source, output);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('publishes shared evidence and exceptions independently of record verification', () =>
  fixture(async (_, output) => {
    const { version } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const { card } = await Bun.file(join(output, 'v1', version, 'scope-award.json')).json();
    expect(card.catalog.verification.status).toBe('unconfirmed');
    expect(card.catalog.sharedFindings.degreeLevel).toMatchObject({
      confidence: 'confirmed',
      sources: [{ url: 'https://college.example/levels', checkedAt: '2025-02-10' }],
    });
    expect(card.catalog.studyOptions[2]).toMatchObject({
      roundId: 'autumn',
      routeId: 'partner',
      findings: { degreeLevel: { result: 'fail' } },
    });
    expect(card.catalog.studyOptions[4].findings.destinationCountry).toMatchObject({
      confidence: 'assumed',
      assumption: 'The partner list includes the Singapore campus.',
      gap: 'The award does not name the campus.',
    });
  }));

test('invalid evidence and broken scopes cannot replace the published Catalog', () =>
  fixture(async (source, output) => {
    const file = Bun.file(join(source, 'scholarships/scope-award/opportunity.yaml'));
    const yaml = await file.text();
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const published = await index.text();
    for (const [from, to] of [
      ['id: nomination', 'id: direct'],
      ['roundId: autumn', 'roundId: missing'],
      ['routeId: campus', 'routeId: missing'],
      ['roundId: autumn', 'roundId: spring'],
      ['roundId: autumn', ''],
      ['id: direct', 'id: direct\n    degreeProgramId: unknown'],
      ['destinationCountry: uk', 'destinationCountry: unknown'],
      ['2025-02-10', '2025-02-31'],
      ['assumption: The', 'assumption: # The'],
      ['gap: The', 'gap: # The'],
      ['https://college.example/b,', 'https://college.example/a,'],
    ] as const) {
      await Bun.write(file, yaml.replace(from, to));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await index.text()).toBe(published);
    }
  }));

test('a sourced residence requirement can stay unknown without losing its rule', () =>
  fixture(async (source, output) => {
    const path = join(source, 'scholarships/archive-award/opportunity.yaml');
    const record = parse(await Bun.file(path).text());
    record.sharedFindings.residence = {
      confidence: 'unknown',
      rule: 'Permanent residence in Indonesia is required.',
      gap: 'Application location does not establish permanent residence.',
      sources: [{ url: 'https://college.example/residence', checkedAt: '2025-06-12' }],
    };
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
    const { version, entries } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const { card } = await Bun.file(join(output, 'v1', version, 'archive-award.json')).json();
    expect(card.catalog.sharedFindings.residence).toEqual(record.sharedFindings.residence);
    expect(
      entries.find((entry: { id: string }) => entry.id === 'archive-award').card.catalogSummary
        .studyOptions[0].confidence.residence,
    ).toBeUndefined();
  }));

test('publishes exact residence assumptions but never lets them replace a known failure or conflict', () =>
  fixture(async (source, output) => {
    const path = join(source, 'scholarships/archive-award/opportunity.yaml');
    const record = parse(await Bun.file(path).text());
    const residence = {
      confidence: 'assumed',
      result: 'pass',
      rule: 'Applicants must not have lived in Germany for more than 15 months before the deadline.',
      assumption: 'You have not lived in Germany for more than 15 months before the deadline.',
      gap: 'Your residence history is unknown; citizenship and Apply From do not establish it.',
      sources: [{ url: 'https://college.example/residence', checkedAt: '2025-06-12' }],
    };
    record.studyOptions[0].findings = { ...record.studyOptions[0].findings, residence };
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const published = await index.text();
    const { entries, version } = JSON.parse(published);
    const summary = entries.find((entry: { id: string }) => entry.id === 'archive-award').card
      .catalogSummary.studyOptions[0];
    expect(summary.confidence.residence).toBe('assumed');
    expect(summary.findings.residence).toEqual(residence);
    const detail = await Bun.file(join(output, 'v1', version, 'archive-award.json')).json();
    expect(detail.card.catalog.studyOptions[0].findings.residence).toEqual(residence);

    for (const blocked of [
      { confidence: 'confirmed', result: 'fail', rule: residence.rule, sources: residence.sources },
      {
        confidence: 'conflicting',
        rule: residence.rule,
        sources: [
          ...residence.sources,
          { url: 'https://college.example/other', checkedAt: '2025-06-12' },
        ],
      },
    ]) {
      record.sharedFindings.residence = blocked;
      await Bun.write(path, stringify(record));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await index.text()).toBe(published);
    }
    delete record.sharedFindings.residence;
    for (const field of ['rule', 'assumption', 'gap', 'sources']) {
      const incomplete = { ...residence, [field]: undefined };
      record.studyOptions[0].findings.residence = incomplete;
      await Bun.write(path, stringify(record));
      await expect(buildCatalog(source, output)).rejects.toThrow();
    }
  }));

test('publishes current course failures without filling missing descriptors from historical terms', () =>
  fixture(async (_, output) => {
    const { entries } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const options = entries.find((entry: { id: string }) => entry.id === 'overlap-award').card
      .catalogSummary.studyOptions;
    expect(options).toHaveLength(9);
    for (const id of ['current-it', 'current-data']) {
      const current = options.find((option: { id: string }) => option.id === id);
      expect(current.confidence.nationality).toBeUndefined();
      expect(current.subject).toBeUndefined();
      expect(current.studyMode).toBeUndefined();
      expect(current.teachingLanguage).toBeUndefined();
    }
    expect(options[0]).toMatchObject({
      pastYear: 2021,
      subject: 'Information Technology',
      confidence: { nationality: 'confirmed', degreeProgramId: 'confirmed', subject: 'confirmed' },
    });
    expect(options[2]).toMatchObject({
      pastYear: 2021,
      subject: 'Data Science',
      studyMode: 'coursework',
      teachingLanguage: 'English',
    });
  }));

test('past terms keep their dated assumption without creating a Round or deadline', () =>
  fixture(async (_, output) => {
    const { version } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const { card } = await Bun.file(join(output, 'v1', version, 'archive-award.json')).json();
    expect(card.catalog.studyOptions[1].pastTerms).toMatchObject({
      year: 2024,
      gap: 'Current terms unavailable.',
    });
    expect(card.catalog.rounds).toBeUndefined();
    expect(card.catalogSummary.hasRounds).toBeUndefined();
    expect(card.catalogSummary.studyOptions[1].pastTerms).toEqual(
      card.catalog.studyOptions[1].pastTerms,
    );
    expect(card.catalogSummary.studyOptions[1].findings).toEqual({});
    expect(card.catalog.sharedFindings.residence).toMatchObject({
      confidence: 'confirmed',
      sources: [{ url: 'https://college.example/rules', checkedAt: '2025-06-12' }],
    });
  }));
