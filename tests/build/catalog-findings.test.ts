import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';
import { catalogSearch } from '../../src/features/catalog/source';
import { studyMatch } from '../../src/features/catalog/study-match';

const output = await mkdtemp(join(tmpdir(), 'catalog-findings-'));
beforeAll(() => buildCatalog('assets/catalog', output));
afterAll(() => rm(output, { recursive: true, force: true }));

const originalSearch = catalogSearch.parse({
  type: 'scholarship',
  degree: 'S2',
  country: 'singapore',
  moreCountries: [
    'japan',
    'korea',
    'china',
    'taiwan',
    'hongkong',
    'uk',
    'region-europe',
    'malaysia',
    'australia',
  ],
  applyFrom: 'indonesia',
  noPriorTies: true,
  fullFunding: true,
  likely: true,
});
const strictSearch = {
  ...originalSearch,
  subject: 'Technology',
  teachingLanguage: 'English',
  noDeparture: true,
};

test('MOFA assumed nationality does not resolve mission attendance or scoped funding gaps', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v1', version, 'mofa-taiwan-scholarship.json'),
  ).json();
  const shared = card.catalog.sharedFindings;
  for (const key of ['attendance', 'noPriorTies']) {
    expect(shared[key].confidence).toBe('unknown');
    expect(shared[key].sources[0].checkedAt).toBe('2026-12-29');
    expect(shared[key].sources[0].excerpt.length).toBeGreaterThan(0);
  }
  expect(shared.nationality).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    countries: ['indonesia'],
  });
  expect(shared.nationality.assumption).toContain(
    'MOFA accepts Indonesian candidates under its special-consideration provision',
  );
  expect(shared.nationality.gap).toContain('mission may decline discretionary consideration');
  expect(shared.nationality.sources[0]).toMatchObject({
    checkedAt: '2026-12-29',
    excerpt:
      'The Scholarship is, in principle, granted to students from countries that have diplomatic relations with Taiwan. However, special consideration may also be given to students from other countries.',
  });
  expect(shared.noDeparture).toMatchObject({ confidence: 'assumed', terms: 'checked-silence' });
  expect(shared.noDeparture.sources).toContainEqual({
    url: 'https://drive.google.com/file/d/1pG75ZEhHMnSuqH2PDJZXCfmE_x37m6z-/view?usp=sharing',
    checkedAt: '2026-12-03',
  });
  const options = card.catalog.studyOptions;
  expect(
    options.find((o: { id: string }) => o.id === 'ntu-low-cost-dorm-masters').findings.fullFunding,
  ).toMatchObject({ confidence: 'assumed', result: 'pass', assessment: { housing: 7900 } });
  expect(
    options.find((o: { id: string }) => o.id === 'ntu-low-off-campus-masters').findings.fullFunding,
  ).toMatchObject({ confidence: 'confirmed', result: 'fail', assessment: { housing: 48000 } });
  expect(
    options.find((o: { id: string }) => o.id === 'nccu-standard-mba-budget').findings.fullFunding
      .sources[0].checkedAt,
  ).toBe('2026-12-03');
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const option of summaries) {
    expect(option.confidence.nationality).toBe('assumed');
    expect(option.confidence.attendance).toBeUndefined();
    expect(option.confidence.noPriorTies).toBeUndefined();
    expect(option.findings.nationality).toEqual(shared.nationality);
  }
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
});

test('DAAD STEM publishes only a dated conditional low-cost match with the exact residence rule', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v1', version, 'daad-stem-scholarship.json')).json();
  const option = card.catalog.studyOptions[0];
  expect(option.id).toBe('computer-science');
  expect(option.roundId).toBe('stem-2027-28');
  expect(option.pastTerms.year).toBe(2026);
  expect(option.findings.residence).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    rule: 'Your application cannot be considered, if you have been resident in Germany for longer than 15 months at the application deadline.',
  });
  expect(option.findings.teachingLanguage.sources[0]).toMatchObject({
    url: 'https://www.uni-saarland.de/en/study/programmes/master/informatics.html',
    checkedAt: '2026-12-29',
  });
  expect(option.findings.fullFunding.assessment).toMatchObject({
    stipend: 5952,
    housing: 1512,
    livingExcludingHousing: 3690,
    mandatoryFees: 412.3,
  });
  expect(option.findings.fullFunding.sources[0].checkedAt).toBe('2026-12-15');
  expect(option.findings.fullFunding.gap).toContain('Initial cash');
  expect(card.catalog.rounds[0].verification.lastVerifiedAt).toBe('2026-12-15');
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match.label).toBe('Likely Match');
    expect(match.pastYear).toBe(2026);
    expect(match.findings?.residence).toEqual(option.findings.residence);
    expect(match.findings?.fullFunding).toEqual(option.findings.fullFunding);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    for (const applyFrom of ['indonesia', 'france', 'germany']) {
      const abroad = studyMatch(summaries, { ...filters, applyFrom })!;
      expect(abroad.label).toBe('Likely Match');
      expect(abroad.findings?.attendance).toEqual(option.findings.attendance);
      const attendance = abroad.findings?.attendance;
      expect(attendance?.confidence).toBe('assumed');
      if (attendance?.confidence !== 'assumed') throw new Error('Expected conditional attendance');
      expect(attendance.assumption).toContain('Indonesia as your DAAD country of origin');
      expect(attendance.gap).toContain(
        'remote steps do not establish application-country eligibility',
      );
      expect(attendance.gap).toContain('obtaining your last degree there');
      expect(abroad.findings?.attendance?.sources).toContainEqual({
        url: 'https://www.daad.de/en/studying-in-germany/scholarships/information-for-scholarship-applicants/',
        checkedAt: '2026-12-29',
        excerpt:
          'In any case, you can apply from your country of origin, even if you currently live in another country and meet the above requirements. Your country of origin is usually the country in which you have spent most of your life and may differ from your nationality.',
      });
      expect(studyMatch(summaries, { ...filters, applyFrom, likely: false })).toBeUndefined();
    }
  }
  expect(
    studyMatch(summaries, { ...strictSearch, degreeProgramId: 'ntu-global-mba' }),
  ).toBeUndefined();
  expect(studyMatch(summaries, { ...strictSearch, subject: 'Management' })).toBeUndefined();
});

test('DAAD All Disciplines retains the access conflict independently of residence and departure', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v1', version, 'daad-all-disciplines.json')).json();
  const findings = card.catalog.studyOptions[0].findings;
  expect(card.url).toBe('https://www.daad.de/go/en/stipa50026200');
  expect(findings.nationality.confidence).toBe('conflicting');
  expect(findings.nationality.gap).toContain('official 2025/26 application-country list');
  expect(findings.nationality.gap).toContain('does not establish the 2027/28 decision');
  expect(findings.nationality.sources).toContainEqual({
    url: 'https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?daad=&detail=50026200&intention=&origin=44&page=1&q=study+scholarship&status=&subjectGrps=',
    checkedAt: '2026-12-29',
    excerpt:
      'If your status and/or country is not included in the list, you cannot apply for this scholarship programme.',
  });
  expect(
    findings.nationality.sources
      .slice(0, 2)
      .every(
        (s: { checkedAt: string; excerpt: string }) =>
          s.checkedAt === '2026-12-29' && s.excerpt.length > 0,
      ),
  ).toBe(true);
  expect(findings.residence).toMatchObject({ confidence: 'assumed', result: 'pass' });
  expect(findings.attendance.confidence).toBe('unknown');
  expect(findings.fullFunding.confidence).toBe('unknown');
  expect(findings.noDeparture).toMatchObject({ confidence: 'assumed', terms: 'checked-silence' });
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toBeUndefined();
  }
});

test('HKUST publishes the real BXAI provider and only the assessed maximum-award MPhil match', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v1', version, 'hkust-asian-future-leaders.json'),
  ).json();
  expect(card.catalog.providers[0]).toMatchObject({
    id: 'bai-xian-asia',
    name: 'Bai Xian Asia Institute',
    website: 'https://www.bxai.org/',
  });
  expect(card.catalog.providers[0].country).toBeUndefined();
  expect(card.catalog.providers[0].verification.officialSourceUrls).toContain(
    'https://fytgs.hkust.edu.hk/scholarships/asian-future-leaders-scholarship-program',
  );
  expect(card.catalog.rounds).toHaveLength(1);
  expect(card.catalog.rounds[0]).toMatchObject({
    id: 'intake-2027-28',
    applicationWindow: { closes: '2027-01-24' },
    routes: [{ id: 'hkust-online', deadline: '2027-01-24' }],
  });
  expect(card.catalog.rounds[0].applicationWindow.opens).toBeUndefined();
  const [option] = card.catalog.studyOptions;
  expect(option).toMatchObject({
    id: 'mphil-computer-science',
    degreeProgramId: 'hkust-mphil-computer-science-and-engineering',
    roundId: 'intake-2027-28',
    routeId: 'hkust-online',
  });
  expect(option.findings.fullFunding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  const funding = option.findings.fullFunding;
  for (const amount of [
    '279,120',
    '49,500',
    '139,200',
    '1,580',
    '190,280',
    '88,840',
    '73,160',
    '61,160',
  ]) {
    expect(funding.assessment.limits).toContain(amount);
  }
  expect(funding.assessment.uncheckedCosts).toContain('unknown, not zero');
  expect(funding.sources.every((s: { checkedAt: string }) => s.checkedAt === '2026-12-29')).toBe(
    true,
  );
  expect(option.findings.attendance.confidence).toBe('assumed');
  expect(option.findings.noDeparture).toMatchObject({
    confidence: 'assumed',
    terms: 'checked-silence',
  });
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match.label).toBe('Likely Match');
    expect(match.findings?.fullFunding).toEqual(funding);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, studyMode: 'coursework' })).toBeUndefined();
    expect(
      studyMatch(summaries, {
        ...filters,
        degreeProgramId: 'hkust-msc-information-and-cyber-security-management',
      }),
    ).toBeUndefined();
  }
});

test('Ulsan publishes its lab-label assumption without hiding fees, duration or English-track gaps', async () => {
  const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v1', version, 'ulsan-mcsl-research-funding.json'),
  ).json();
  expect(card.catalog.rounds).toBeUndefined();
  expect(card.catalog.verification).toMatchObject({
    lastCheckedAt: '2026-12-29',
    lastVerifiedAt: '2026-12-18',
  });
  const [option] = card.catalog.studyOptions;
  expect(option.id).toBe('graduate-research');
  expect(option.pastTerms.year).toBe(2026);
  expect(option.findings.teachingLanguage.confidence).toBe('assumed');
  expect(option.findings.teachingLanguage.gap).toContain('Confirm MCSL placement');
  const funding = option.findings.fullFunding;
  expect(funding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: {
      basis: 'qualitative',
      method: 'provider-label',
      claim: 'Full scholarship with following living support.',
    },
  });
  for (const amount of [
    '800,000',
    '5,698,000',
    '775,000',
    '100,000',
    '60,000',
    '82,000',
    '70,000',
    '16,000,000',
    '1,638,560',
    '750,000–1,000,000',
  ]) {
    expect(funding.assessment.limits).toContain(amount);
  }
  expect(funding.assessment.limits).toContain('does not prove 24 stipend payments');
  expect(funding.sources).toContainEqual({
    url: 'https://mcsl.ulsan.ac.kr/opportunities',
    checkedAt: '2026-12-29',
    excerpt: 'Full scholarship with following living support. Around 800,000 KRW/month (M.S.)',
  });
  expect(funding.sources).toContainEqual({
    url: 'https://www.studyinkorea.go.kr/eng/life/livingExpense.do',
    checkedAt: '2026-12-18',
  });
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match.label).toBe('Likely Match');
    expect(match.pastYear).toBe(2026);
    expect(match.findings?.fullFunding).toEqual(funding);
    expect(match.findings?.teachingLanguage).toEqual(option.findings.teachingLanguage);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(
      studyMatch(summaries, {
        ...filters,
        degreeProgramId: 'hkust-mphil-computer-science-and-engineering',
      }),
    ).toBeUndefined();
  }
});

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
