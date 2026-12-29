import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCatalog } from '../../scripts/build-catalog';
import { parse, stringify } from 'yaml';

test('publishes qualitative funding with exact scope, dated evidence and unchecked costs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'qualitative-funding-'));
  try {
    const source = join(root, 'source'),
      output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/funding', source, { recursive: true });
    const path = join(source, 'scholarships/budget-award/opportunity.yaml');
    const record = parse(await Bun.file(path).text());
    const numericBudget = record.sharedFindings.fullFunding.assessment;
    record.sharedFindings.fullFunding = {
      confidence: 'assumed',
      result: 'pass',
      assumption:
        'The provider full-scholarship label covers tuition, housing and ordinary living costs.',
      gap: 'Costs and renewal remain unchecked.',
      sources: [
        {
          url: 'https://college.example/budget-award',
          checkedAt: '2025-05-01',
          excerpt: 'A full scholarship for the MSc in Data Science.',
        },
      ],
      assessment: {
        basis: 'qualitative',
        method: 'provider-label',
        claim: 'A full scholarship for the MSc in Data Science.',
        scope: 'Data Science MSc in London, 2025 intake.',
        place: 'London',
        period: '2025–2026',
        uncheckedCosts: 'Housing, ordinary living costs and renewal duration remain unchecked.',
        limits: 'Admission and selection are separate requirements.',
      },
    };
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
    const { version, entries } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const summary = entries.find((entry: { id: string }) => entry.id === 'budget-award').card
      .catalogSummary.studyOptions[0];
    expect(summary.confidence.fullFunding).toBe('assumed');
    expect(summary.findings.fullFunding).toEqual(record.sharedFindings.fullFunding);
    expect(summary.findings.nationality).toBeUndefined();
    const { card } = await Bun.file(join(output, 'v1', version, 'budget-award.json')).json();
    expect(card.catalog.sharedFindings.fullFunding).toEqual(record.sharedFindings.fullFunding);
    expect(card.catalogSummary.studyOptions[1].confidence.fullFunding).toBeUndefined();

    const publication = await Bun.file(join(output, 'v1/discovery.json')).text();
    const valid = structuredClone(record.sharedFindings.fullFunding);
    const invalid = [
      { ...valid, confidence: 'confirmed' },
      { ...valid, assumption: '' },
      { ...valid, gap: '' },
      { ...valid, sources: [] },
      { ...valid, sources: [{ url: 'https://college.example/budget-award' }] },
      {
        ...valid,
        assessment: { ...valid.assessment, knownBudget: { ...numericBudget, tuition: 9000 } },
      },
      { ...valid, assessment: { ...valid.assessment, stipend: 0 } },
      ...['claim', 'scope', 'place', 'period', 'limits', 'uncheckedCosts', 'method'].map(
        (field) => {
          const assessment = { ...valid.assessment };
          delete assessment[field];
          return { ...valid, assessment };
        },
      ),
    ];
    for (const finding of invalid) {
      record.sharedFindings.fullFunding = finding;
      await Bun.write(path, stringify(record));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await Bun.file(join(output, 'v1/discovery.json')).text()).toBe(publication);
    }
    record.sharedFindings.fullFunding = {
      ...valid,
      assessment: { ...valid.assessment, method: 'inference', knownBudget: numericBudget },
    };
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('qualitative assumptions retain known budgets and cannot replace funding failures or conflicts', async () => {
  const root = await mkdtemp(join(tmpdir(), 'funding-protections-'));
  try {
    const source = join(root, 'source'),
      output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/funding', source, { recursive: true });
    await buildCatalog(source, output);
    const path = join(source, 'scholarships/budget-award/opportunity.yaml');
    const original = parse(await Bun.file(path).text());
    const assumed = {
      confidence: 'assumed',
      result: 'pass',
      assumption: 'The provider label covers ordinary costs.',
      gap: 'Costs remain unchecked.',
      sources: [{ url: 'https://college.example/budget-award', checkedAt: '2025-05-01' }],
      assessment: {
        basis: 'qualitative',
        method: 'provider-label',
        claim: 'Full scholarship.',
        scope: 'Data Science MSc in London.',
        place: 'London',
        period: '2025–2026',
        limits: 'Selection is not guaranteed.',
        uncheckedCosts: 'Costs remain unchecked.',
      },
    };
    const file = Bun.file(join(output, 'v1/discovery.json'));
    const published = await file.text();
    for (const shared of [
      original.sharedFindings.fullFunding,
      {
        ...assumed,
        assessment: {
          ...assumed.assessment,
          knownBudget: original.sharedFindings.fullFunding.assessment,
        },
      },
      { confidence: 'conflicting', sources: original.sharedFindings.fullFunding.sources },
      original.studyOptions[1].findings.fullFunding,
    ]) {
      const record = structuredClone(original);
      record.sharedFindings.fullFunding = shared;
      record.studyOptions[0].findings = { fullFunding: assumed };
      await Bun.write(path, stringify(record));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await file.text()).toBe(published);
    }
    const record = structuredClone(original);
    record.studyOptions[0].findings = {
      fullFunding: {
        ...assumed,
        assessment: {
          ...assumed.assessment,
          knownBudget: original.sharedFindings.fullFunding.assessment,
        },
      },
    };
    await Bun.write(path, stringify(record));
    await expect(buildCatalog(source, output)).rejects.toThrow();
    expect(await file.text()).toBe(published);
    record.studyOptions[0].findings.fullFunding.sources =
      original.sharedFindings.fullFunding.sources;
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
    const { entries } = await file.json();
    const retained = entries.find((entry: { id: string }) => entry.id === 'budget-award').card
      .catalogSummary.studyOptions[0].findings.fullFunding;
    expect(retained.assessment.knownBudget).toMatchObject({
      stipend: 16000,
      housing: 9000,
      livingExcludingHousing: 6000,
    });
    expect(retained.sources).toContainEqual({
      url: 'https://budget.example/london',
      checkedAt: '2025-05-02',
    });
    const retainedDetail = await Bun.file(
      join(output, 'v1', (await file.json()).version, 'budget-award.json'),
    ).json();
    expect(retainedDetail.card.catalog.studyOptions[0].findings.fullFunding.sources).toEqual(
      retained.sources,
    );
    record.studyOptions[0].findings.fullFunding = {
      confidence: 'confirmed',
      result: 'fail',
      sources: assumed.sources,
      assessment: {
        ...assumed.assessment,
        method: 'inference',
        claim: 'Tuition only. Housing and living costs are excluded.',
      },
    };
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
    const excluded = (await file.json()).entries.find(
      (entry: { id: string }) => entry.id === 'budget-award',
    ).card.catalogSummary.studyOptions[0];
    expect(excluded.confidence.fullFunding).toBeUndefined();
    expect(excluded.findings.fullFunding).toBeUndefined();
    const { version } = await file.json();
    const { card } = await Bun.file(join(output, 'v1', version, 'budget-award.json')).json();
    expect(card.catalog.studyOptions[0].findings.fullFunding).toMatchObject({
      confidence: 'confirmed',
      result: 'fail',
      assessment: { claim: 'Tuition only. Housing and living costs are excluded.' },
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('passing budgets need evidence for zero housing or living costs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'zero-funding-'));
  try {
    const source = join(root, 'source'),
      output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/funding', source, { recursive: true });
    const path = join(source, 'scholarships/budget-award/opportunity.yaml');
    const record = parse(await Bun.file(path).text());
    const assessment = record.sharedFindings.fullFunding.assessment;
    Object.assign(assessment, {
      stipend: 1,
      tuition: 0,
      tuitionWaiver: 0,
      mandatoryFees: 0,
      taxes: 0,
      housing: 0,
      livingExcludingHousing: 0,
    });
    await Bun.write(path, stringify(record));
    await expect(buildCatalog(source, output)).rejects.toThrow();
    assessment.zeroCostEvidence = {
      housing: 'The award provides a room at no charge.',
      livingExcludingHousing: 'The award provides meals and all ordinary living needs in kind.',
    };
    await Bun.write(path, stringify(record));
    await buildCatalog(source, output);
    const published = await Bun.file(join(output, 'v1/discovery.json')).text();
    const documented = structuredClone(assessment);
    record.sharedFindings.fullFunding = {
      confidence: 'assumed',
      result: 'pass',
      assumption: 'The full-scholarship label applies.',
      gap: 'Other costs remain unchecked.',
      sources: record.sharedFindings.fullFunding.sources,
      assessment: {
        basis: 'qualitative',
        method: 'provider-label',
        claim: 'Full scholarship.',
        scope: 'Data Science MSc.',
        place: 'London',
        period: '2025–2026',
        limits: 'Selection is separate.',
        uncheckedCosts: 'Housing and living costs.',
        knownBudget: { ...documented, zeroCostEvidence: undefined },
      },
    };
    await Bun.write(path, stringify(record));
    await expect(buildCatalog(source, output)).rejects.toThrow();
    expect(await Bun.file(join(output, 'v1/discovery.json')).text()).toBe(published);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('publishes one award budget with dated evidence and the course-specific shortfall', async () => {
  const root = await mkdtemp(join(tmpdir(), 'funding-'));
  try {
    const source = join(root, 'source');
    const output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/funding', source, { recursive: true });
    await buildCatalog(source, output);
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const { version } = await index.json();
    const detail = async (id: string) =>
      (await Bun.file(join(output, 'v1', version, id + '.json')).json()).card.catalog;
    const award = await detail('budget-award');
    expect(award.sharedFindings.fullFunding).toMatchObject({
      result: 'pass',
      confidence: 'confirmed',
      sources: [
        { url: 'https://college.example/budget-award' },
        { url: 'https://budget.example/london', checkedAt: '2025-05-02' },
      ],
      assessment: {
        place: 'London',
        period: 'September 2025 to August 2026',
        currency: 'GBP',
        stipend: 16000,
        tuition: 0,
        taxes: 500,
        mandatoryFees: 500,
        housing: 9000,
        livingExcludingHousing: 6000,
      },
    });
    expect(award.studyOptions[1]).toMatchObject({
      degreeProgramId: 'software-msc',
      findings: { fullFunding: { result: 'fail', assessment: { tuition: 9000 } } },
    });
    expect((await detail('waiver-award')).sharedFindings.fullFunding).toMatchObject({
      result: 'fail',
      assessment: { tuitionWaiver: 9000, stipend: 0 },
    });
    expect((await detail('estimated-award')).sharedFindings.fullFunding).toMatchObject({
      confidence: 'assumed',
      assumption: 'Shared housing is available.',
      gap: 'Room allocation is pending.',
    });
    expect((await detail('uncosted-award')).sharedFindings.fullFunding.confidence).toBe('unknown');

    const file = Bun.file(join(source, 'scholarships/budget-award/opportunity.yaml'));
    const yaml = await file.text();
    for (const [from, to] of [
      ['stipend: 16000', 'stipend: 15999'],
      ['taxes: 500', 'taxes: 501'],
      ['mandatoryFees: 500', 'mandatoryFees: 501'],
      ['stipend: 16000', 'stipend: 0'],
      ['housing: 9000', 'housing: -1'],
      ['currency: GBP', 'currency: ZZZ'],
      ['tuition: 0', 'tuition: 1'],
      ['period: September 2025 to August 2026', ''],
      ['limits: Travel', 'rent: 9000\n      limits: Travel'],
    ] as const) {
      await Bun.write(file, yaml.replace(from, to));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect((await index.json()).version).toBe(version);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
