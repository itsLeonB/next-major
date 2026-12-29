import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';

const output = await mkdtemp(join(tmpdir(), 'catalog-findings-'));
beforeAll(() => buildCatalog('assets/catalog', output));
afterAll(() => rm(output, { recursive: true, force: true }));

test('publishes standard subjects and their own evidence on supported named courses', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  for (const [award, program, subject, confidence] of [
    ['eth-esop', 'eth-zurich-msc-cyber-security', 'Cybersecurity', 'confirmed'],
    [
      'keio-design-the-future-award',
      'keio-international-graduate-program-advanced-science-and-technology-masters',
      'Informatics',
      'confirmed',
    ],
    [
      'australia-awards',
      'university-of-queensland-master-of-information-technology',
      'Information Technology',
      'assumed',
    ],
    [
      'pku-beijing-government-scholarship',
      'peking-university-computer-science-and-technology-masters-beijing',
      'Computer Science',
      'confirmed',
    ],
  ]) {
    const { card } = await Bun.file(join(output, 'v1', version, award + '.json')).json();
    const option = card.catalog.studyOptions.find(
      (item: { degreeProgramId?: string }) => item.degreeProgramId === program,
    );
    expect(option.subject).toBe(subject);
    expect(option.findings.subject).toMatchObject({ result: 'pass', confidence });
    expect(option.findings.subject.sources.length).toBeGreaterThan(0);
    const summary = entries
      .find((entry: { id: string }) => entry.id === award)
      .card.catalogSummary.studyOptions.find((item: { id: string }) => item.id === option.id);
    expect(summary.subject).toBe(subject);
    expect(summary.confidence.subject).toBe(confidence);
    const published = await Bun.file(
      join(output, 'v1', version, 'programs', program + '.json'),
    ).json();
    expect(published.program.subjects).toContain(subject);
  }
});

test('residence restrictions never publish a pass from citizenship or application location', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  for (const id of [
    'invest-your-talent-italy',
    'australia-awards',
    'ares-international-training-scholarship',
    'daad-epos',
    'daad-stem-scholarship',
    'danish-government-aalborg-university',
    'danish-government-copenhagen',
    'si-global-professionals',
    'knight-hennessy',
    'tokyo-global-partner',
  ]) {
    const { card } = await Bun.file(join(output, 'v1', version, id + '.json')).json();
    expect(
      card.catalog.studyOptions.some(
        (option: { findings?: { residence?: unknown } }) =>
          option.findings?.residence ?? card.catalog.sharedFindings?.residence,
      ),
    ).toBe(true);
    for (const option of card.catalog.studyOptions) {
      const residence = option.findings?.residence ?? card.catalog.sharedFindings?.residence;
      if (!residence) continue;
      expect(residence.confidence).toBe('unknown');
      expect(residence.rule.length).toBeGreaterThan(0);
      expect(residence.sources.length).toBeGreaterThan(0);
      expect(
        entries
          .find((entry: { id: string }) => entry.id === id)
          .card.catalogSummary.studyOptions.find((item: { id: string }) => item.id === option.id)
          .confidence.residence,
      ).toBeUndefined();
    }
  }
  const { card } = await Bun.file(join(output, 'v1', version, 'sparck-ai.json')).json();
  expect(
    card.catalog.studyOptions.find((option: { id: string }) => option.id === 'newcastle-ai-2026')
      .findings.residence,
  ).toMatchObject({
    confidence: 'unknown',
    rule: 'Applicants must be domiciled in one of the listed countries, including Indonesia, at application.',
  });
  const ares = await Bun.file(
    join(output, 'v1', version, 'ares-international-training-scholarship.json'),
  ).json();
  expect(ares.card.catalog.sharedFindings.noPriorTies).toMatchObject({
    confidence: 'confirmed',
    result: 'pass',
  });
});
