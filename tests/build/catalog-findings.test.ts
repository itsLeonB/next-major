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
  subject: ['Technology'],
  teachingLanguage: ['English'],
  noDeparture: true,
};

test('MOFA assumed nationality does not resolve mission attendance or scoped funding gaps', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'mofa-taiwan-scholarship.json'),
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
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'daad-stem-scholarship.json')).json();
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
      const abroad = studyMatch(summaries, { ...filters, applyFrom: [applyFrom] })!;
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
      expect(
        studyMatch(summaries, { ...filters, applyFrom: [applyFrom], likely: false }),
      ).toBeUndefined();
    }
  }
  expect(
    studyMatch(summaries, { ...strictSearch, degreeProgramId: 'ntu-global-mba' }),
  ).toBeUndefined();
  expect(studyMatch(summaries, { ...strictSearch, subject: ['Management'] })).toBeUndefined();
});

test('DAAD All Disciplines retains the access conflict independently of residence and departure', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'daad-all-disciplines.json')).json();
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
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'hkust-asian-future-leaders.json'),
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
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'ulsan-mcsl-research-funding.json'),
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

test('PKU Beijing Type A keeps the English tuition gap without inheriting another package', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'pku-beijing-government-scholarship.json'),
  ).json();
  expect(card.catalog.verification).toMatchObject({
    lastCheckedAt: '2026-12-29',
    lastVerifiedAt: '2026-11-30',
  });
  expect(card.catalog.rounds.map((round: { id: string }) => round.id).sort()).toEqual([
    'graduate-2026',
    'graduate-2027',
  ]);
  for (const option of card.catalog.studyOptions) {
    expect(option.roundId).toBe('graduate-2027');
    expect(option.findings.fullFunding.confidence).toBe('unknown');
    for (const limit of ['50,000', '150,000', '800', '36 payments', 'Types B/C']) {
      expect(option.findings.fullFunding.gap).toContain(limit);
    }
    expect(option.findings.fullFunding.sources).toContainEqual({
      url: 'https://isd.pku.edu.cn/en/detail.php?id=857',
      checkedAt: '2026-12-29',
      excerpt: 'The application fee for each program or major is 800 RMB.',
    });
  }
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
});

test('CSC matches only the assessed CSU package without bypassing departure or other Route gaps', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'chinese-government-scholarship.json'),
  ).json();
  expect(card.catalog.verification.lastVerifiedAt).toBe('2026-11-29');
  expect(card.catalog.rounds.map((round: { id: string }) => round.id).sort()).toEqual([
    'csu-silk-road-2027',
    'indonesia-2027',
    'pku-graduate-2026',
  ]);
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  const [csu, pku, embassy] = card.catalog.studyOptions;
  expect(csu.findings.fullFunding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: { basis: 'qualitative', method: 'provider-label' },
  });
  expect(csu.findings.fullFunding.assessment.limits).toContain('CNY 500');
  expect(csu.findings.fullFunding.sources[0]).toMatchObject({
    checkedAt: '2026-12-29',
    excerpt:
      'The full scholarship includes tuition fees, on-campus accommodation, medical insurance fees, and monthly living allowances.',
  });
  expect(pku.findings.fullFunding.confidence).toBe('unknown');
  expect(pku.pastTerms.year).toBe(2026);
  expect(embassy.findings.fullFunding.assessment).toMatchObject({
    basis: 'qualitative',
    method: 'provider-label',
    claim: 'Full scholarship',
  });
  expect(embassy.findings.fullFunding.assessment.limits).toContain(
    'International travel is explicitly not covered',
  );
  for (const option of card.catalog.studyOptions) {
    expect(option.findings.noDeparture.confidence).toBe('unknown');
    expect(option.findings.noDeparture.sources[0]).toMatchObject({
      url: 'https://cwc.sisu.edu.cn/__local/2/D5/08/2822E65D0D2093F49A609C3D531_E6A9FE2E_96826.pdf',
      checkedAt: '2026-12-29',
      excerpt: '奖学金生在毕业、结业、肄业、退学后，须在规定的时间内离境。',
    });
    expect(
      studyMatch(
        summaries.filter((summary: { id: string }) => summary.id === option.id),
        strictSearch,
      ),
    ).toBeUndefined();
    if (option.id !== 'csu-silk-road-masters') {
      expect(
        studyMatch(
          summaries.filter((summary: { id: string }) => summary.id === option.id),
          originalSearch,
        ),
      ).toBeUndefined();
    }
  }
  expect(studyMatch(summaries, originalSearch)).toMatchObject({
    id: 'csu-silk-road-masters',
    label: 'Likely Match',
  });
  expect(studyMatch(summaries, { ...originalSearch, likely: false })).toBeUndefined();
  expect(
    studyMatch(summaries, {
      ...originalSearch,
      degreeProgramId: 'peking-university-computer-science-and-technology-masters-beijing',
    }),
  ).toBeUndefined();
  expect(studyMatch(summaries, { ...strictSearch, noDeparture: false })).toMatchObject({
    id: 'csu-silk-road-masters',
    label: 'Likely Match',
  });
});

test('Xiamen retains its historical package without passing unresolved local or Technology rules', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'xiamen-mofcom-scholarship-csc.json'),
  ).json();
  const [masters, doctorate] = card.catalog.studyOptions;
  expect(masters).toMatchObject({
    id: 'xiamen-masters',
    roundId: 'enrollment-2026',
    routeId: 'type-a',
    pastTerms: { year: 2026 },
  });
  expect(masters.findings.nationality).toMatchObject({
    confidence: 'confirmed',
    result: 'pass',
    countries: ['indonesia'],
  });
  expect(masters.findings.nationality.sources[1]).toMatchObject({
    url: 'https://corpu.kemkes.go.id/b/china-scholarship-council-csc-2026-upqexqf7',
    checkedAt: '2026-12-29',
  });
  expect(masters.findings.subject.confidence).toBe('unknown');
  expect(masters.findings.subject.gap).toContain('21 Xiamen');
  expect(masters.findings.attendance.confidence).toBe('unknown');
  expect(masters.findings.attendance.gap).toContain('civil-service nomination');
  expect(masters.findings.noDeparture.confidence).toBe('unknown');
  expect(masters.findings.noDeparture.gap).toContain('return-service agreements remain unverified');
  expect(masters.findings.fullFunding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: { basis: 'qualitative', method: 'provider-label' },
  });
  expect(masters.findings.fullFunding.assessment.period).toContain('not a promise of 24 payments');
  expect(masters.findings.fullFunding.assessment.uncheckedCosts).toContain('not zero');
  expect(doctorate.findings.fullFunding.confidence).toBe('unknown');
  expect(doctorate.findings.noDeparture).toEqual({
    confidence: 'unknown',
    gap: masters.findings.noDeparture.gap,
    sources: doctorate.findings.degreeLevel.sources,
  });
  expect(card.catalog.verification.lastVerifiedAt).toBe('2026-11-29');
  expect(card.catalog.rounds.map((round: { id: string }) => round.id)).toEqual(['enrollment-2026']);
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  const doctoralSearch = { ...originalSearch, degree: 'S3' as const, fullFunding: false };
  expect(studyMatch(summaries, doctoralSearch)).toMatchObject({ id: 'xiamen-doctorate' });
  expect(studyMatch(summaries, { ...doctoralSearch, noDeparture: true })).toBeUndefined();
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
});

test('POSTECH AIM uses the latest dated general package only as an explicit MS funding inference', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'postech-aim-research-assistantship.json'),
  ).json();
  expect(card.catalog.rounds).toBeUndefined();
  expect(card.catalog.verification.lastCheckedAt).toBe('2026-12-30');
  const [option] = card.catalog.studyOptions;
  expect(option).toMatchObject({
    id: 'aim-masters-2026-terms',
    degreeLevel: 'S2',
    subject: 'Technology',
    teachingLanguage: 'English',
    pastTerms: { year: 2026 },
  });
  const funding = option.findings.fullFunding;
  expect(funding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  expect(funding.assumption).toContain('modified 9 December 2026');
  expect(funding.assumption).toContain('1,500,000');
  expect(funding.assessment.limits).toContain('966,000');
  expect(funding.assessment.limits).toContain('not extra income');
  expect(funding.assessment.scope).toContain("not the lab's Ph.D.-only full-funding label");
  expect(funding.assessment.uncheckedCosts).toContain('Unknown amounts are not zero');
  expect(funding.sources).toContainEqual({
    url: 'https://www.studyinkorea.go.kr/en/search/universityInfo.do?tab=univ-basic-info&univCd=100400',
    checkedAt: '2026-12-30',
    excerpt:
      'MS : Minimum KRW 1,500,000/month / PhD : Minimum KRW 2,000,000/month (living allowance; tuition and dormitory fee covered separately)',
  });
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  expect(summaries[0].confidence.fullFunding).toBe('assumed');
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match).toMatchObject({
      id: 'aim-masters-2026-terms',
      label: 'Likely Match',
      pastYear: 2026,
    });
    expect(match.findings?.fullFunding).toEqual(funding);
    expect(match.findings?.attendance).toEqual(card.catalog.sharedFindings.attendance);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(
      studyMatch(summaries, { ...filters, degreeProgramId: 'kaist-msc-data-science' }),
    ).toBeUndefined();
  }
});

test('POSCO permits disclosed assumed access without mixing POSTECH and KDI terms', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'posco-global-scholarship.json'),
  ).json();
  expect(card.catalog.verification).toMatchObject({
    lastCheckedAt: '2026-12-30',
    lastVerifiedAt: '2026-11-17',
  });
  expect(card.catalog.rounds.map((round: { id: string }) => round.id)).toEqual(['kdi-spring-2027']);
  const attendance = card.catalog.sharedFindings.attendance;
  expect(attendance).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    steps: [
      { name: 'Admission application and school nomination', presence: 'remote' },
      { name: 'Department evaluation or interview if required', presence: 'remote' },
      { name: 'Foundation selection interview', presence: 'remote' },
    ],
    sources: expect.arrayContaining([
      {
        url: 'https://adm-g.postech.ac.kr/eng/admission/guide/',
        checkedAt: '2026-12-30',
        excerpt:
          'Applicants who pass the document review may be asked to take an online or on-site interview or a written test.',
      },
    ]),
  });
  const [postech, kdi] = card.catalog.studyOptions;
  expect(postech.id).toBe('postech-masters-general-terms');
  const funding = postech.findings.fullFunding;
  expect(funding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  expect(funding.assumption).toContain('22 monthly living allowances, not 24');
  expect(funding.assumption).toContain('80,000');
  for (const amount of ['23,000,000', '21,146,400', '1,773,600', '875,600', '629,400']) {
    expect(funding.assessment.limits).toContain(amount);
  }
  expect(22 * 1_000_000 + 1_000_000 - 660 * 1335 * 24 - 80_000 - 898_000).toBe(875_600);
  expect(funding.assessment.scope).toContain('low-cost graduate housing');
  expect(funding.assessment.uncheckedCosts).toContain('Unknown amounts are not zero');
  expect(postech.findings.fullFunding.sources).toContainEqual({
    url: 'https://postf.org/en/asia/abroad/business',
    checkedAt: '2026-12-30',
    excerpt:
      "Master's program: Full tuition for 4 semesters and living expenses for 22 months (KRW 1,000,000/month).",
  });
  expect(kdi).toMatchObject({ id: 'kdi-spring-2027-masters', roundId: 'kdi-spring-2027' });
  expect(kdi.findings.subject.confidence).toBe('unknown');
  expect(kdi.findings.fullFunding.confidence).toBe('unknown');
  expect(kdi.findings.fullFunding.gap).toContain('February–December 2027');
  expect(kdi.findings.fullFunding.sources).toContainEqual({
    url: 'https://kdischool.ac.kr/boardDownload.es?mid=a60501040000&bid=0039&list_no=20269&seq=1',
    checkedAt: '2026-12-30',
    excerpt: 'Recipients must not receive other external scholarships concurrently.',
  });
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  expect(summaries[0].confidence.fullFunding).toBe('assumed');
  expect(summaries[0].confidence.attendance).toBe('assumed');
  expect(attendance.assumption).toContain('reviewed terms state no explicit exclusion');
  expect(attendance.gap).toContain('An explicit in-person requirement would invalidate it');
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match).toMatchObject({ id: 'postech-masters-general-terms', label: 'Likely Match' });
    expect(match.findings?.attendance).toEqual(attendance);
    expect(match.findings?.fullFunding).toEqual(funding);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(
      studyMatch(
        summaries.filter((o: { id: string }) => o.id === kdi.id),
        filters,
      ),
    ).toBeUndefined();
    expect(
      studyMatch([{ ...summaries[0], requiredPresence: [['korea']] }], filters),
    ).toBeUndefined();
    expect(
      studyMatch(summaries, { ...filters, degreeProgramId: 'kaist-msc-data-science' }),
    ).toBeUndefined();
  }
});

test('KAIST publishes a scoped Data Science Likely Match with dated campus-budget limits', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'kaist-global-presidential-scholarship.json'),
  ).json();
  expect(card.catalog.rounds).toBeUndefined();
  const [option] = card.catalog.studyOptions;
  expect(option).toMatchObject({
    id: 'kaist-data-science',
    degreeProgramId: 'kaist-msc-data-science',
    degreeLevel: 'S2',
    subject: 'Data Science',
    teachingLanguage: 'English',
  });
  const funding = option.findings.fullFunding;
  expect(funding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  expect(funding.assessment.limits).toContain('2023');
  expect(funding.assessment.limits).toContain('11,070,787');
  expect(funding.assessment.limits).toContain(
    'neither twelve payments nor current affordability is confirmed',
  );
  expect(funding.gap).toContain('24 paid months');
  expect(funding.assessment.uncheckedCosts).toContain('renewal');
  expect(funding.sources).toContainEqual({
    url: 'https://admission.kaist.ac.kr/intl-graduate/FinancialSupport/CostofAttendance',
    checkedAt: '2026-12-30',
    excerpt: 'The grants will cover the full tuition fee and guarantee minimum living expenses.',
  });
  const summaries = entries.find((e: { id: string }) => e.id === card.id).card.catalogSummary
    .studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match).toMatchObject({ id: 'kaist-data-science', label: 'Likely Match' });
    expect(match.findings?.fullFunding).toEqual(funding);
    expect(match.findings?.attendance).toEqual(option.findings.attendance);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, studyMode: 'coursework' })).toBeUndefined();
    expect(
      studyMatch(summaries, { ...filters, degreeProgramId: 'ntu-global-mba' }),
    ).toBeUndefined();
  }
});

test('publishes standard subjects and their own evidence on supported named courses', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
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
    const { card } = await Bun.file(join(output, 'v2', version, award + '.json')).json();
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
      join(output, 'v2', version, 'programs', program + '.json'),
    ).json();
    expect(published.program.subjects).toContain(subject);
  }
});

test('Tokyo retains its dated route and blocks unsupported English teaching and remote selection', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'tokyo-global-partner.json')).json();
  expect(card.catalog.verification).toMatchObject({
    lastCheckOutcome: 'unchanged',
    lastCheckedAt: '2026-12-30',
    lastVerifiedAt: '2026-12-08',
  });
  const option = card.catalog.studyOptions.find(
    (item: { id: string }) => item.id === 'systems-design-masters',
  );
  expect(option).toMatchObject({
    roundId: 'april-2027',
    routeId: 'systems-design',
    pastTerms: { year: 2026 },
  });
  const doctorate = card.catalog.studyOptions.find(
    (item: { id: string }) => item.id === 'systems-design-doctorate',
  );
  expect(doctorate.findings.teachingLanguage).toEqual({
    confidence: 'unknown',
    gap: 'Confirm a funded laboratory that offers the full degree in English.',
    sources: [
      {
        url: 'https://www.tmu.ac.jp/english/education/english-taught_degree_programs.html',
        checkedAt: '2026-12-08',
      },
    ],
  });
  expect(option.findings.teachingLanguage.confidence).toBe('unknown');
  expect(option.findings.teachingLanguage.sources).toContainEqual({
    url: 'https://www.sd.tmu.ac.jp/english/admissions/postgraduate.html',
    checkedAt: '2026-12-30',
    excerpt:
      'Classes of Master’s program at TMU are mostly in Japanese so you may require Japanese language skills.',
  });
  expect(option.findings.attendance).toMatchObject({
    confidence: 'unknown',
    sources: [
      expect.objectContaining({
        checkedAt: '2026-12-30',
        excerpt: 'Test Venue: Location designated by the school',
      }),
    ],
  });
  expect(option.findings.residence.rule).toContain('special permanent resident status');
  expect(option.findings.teachingLanguage.sources[0]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: expect.stringContaining(
      'obtain degrees in English depending on the laboratory/supervisor',
    ),
  });
  expect(option.findings.fullFunding.sources[1].checkedAt).toBe('2026-11-27');
  expect(card.catalog.rounds[0].verification.lastVerifiedAt).toBe('2026-12-08');
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
});

test('MEXT separates regular master’s benefits from preparation and keeps its funding gap blocking', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'mext.json')).json();
  expect(card.catalog.verification).toMatchObject({
    lastCheckOutcome: 'failed',
    lastCheckedAt: '2026-12-30',
    lastVerifiedAt: '2026-12-03',
  });
  const [option] = card.catalog.studyOptions;
  expect(option).toMatchObject({
    id: 'indonesia-research-masters-2027',
    roundId: 'research-students-2027',
    routeId: 'indonesia-embassy',
  });
  expect(option.findings.fullFunding.confidence).toBe('unknown');
  expect(option.findings.fullFunding.gap).toContain(
    'not the JPY 143,000 non-degree preparation rate',
  );
  expect(option.findings.fullFunding.sources[1]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: expect.stringContaining('144,000 yen per month'),
  });
  expect(option.findings.noDeparture).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    terms: 'checked-silence',
  });
  expect(
    option.findings.attendance.steps.map((step: { presence: string[] }) => step.presence),
  ).toEqual([['indonesia'], ['indonesia']]);
  const embassyRound = card.catalog.rounds.find(
    (round: { id: string }) => round.id === 'research-students-2027',
  );
  expect(embassyRound.verification.lastCheckedAt).toBe('2026-08-29');
  expect(embassyRound.routes[0].id).toBe('indonesia-embassy');
  expect(card.catalog.eligibleUniversitiesComplete).toBe(false);
  expect(card.catalog.eligibleUniversities).toContainEqual(
    expect.objectContaining({ id: 'uni-kyoto-university' }),
  );
  const kyoto = card.catalog.studyOptions.find(
    (item: { id: string }) => item.id === 'kyoto-masters-cost-scenario-2027',
  );
  expect(kyoto).toMatchObject({ roundId: 'research-students-2027', routeId: 'indonesia-embassy' });
  expect(kyoto.findings.fullFunding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  expect(kyoto.findings.fullFunding.assessment.limits).toContain('2021–2022');
  expect(kyoto.findings.fullFunding.assessment.limits).toContain('JPY 51,000');
  expect(kyoto.findings.fullFunding.assessment.limits).toContain('Do not add rent again');
  expect(kyoto.findings.fullFunding.gap).toContain('initial cash remain unchecked');
  expect(kyoto.findings.fullFunding.sources[1]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: expect.stringContaining('93,000 JPY per month'),
  });
  expect(kyoto.findings.attendance).toMatchObject({
    confidence: 'unknown',
    sources: [
      expect.objectContaining({
        checkedAt: '2026-12-30',
        excerpt: expect.stringContaining('required to pass the entrance exam'),
      }),
    ],
  });
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  const withoutNaist = summaries.filter(
    (item: { id: string }) => item.id !== 'naist-information-science-2027',
  );
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(withoutNaist, filters)).toBeUndefined();
    expect(studyMatch(withoutNaist, { ...filters, likely: false })).toBeUndefined();
  }
  expect(
    studyMatch(summaries, { ...originalSearch, fullFunding: false, noDeparture: true }),
  ).toMatchObject({ label: 'Likely Match' });
  expect(
    studyMatch(summaries, {
      ...originalSearch,
      fullFunding: false,
      noDeparture: true,
      likely: false,
    }),
  ).toBeUndefined();
});

test('NAIST publishes a historical MEXT computing match without borrowing embassy or standalone-award terms', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'mext.json')).json();
  const option = card.catalog.studyOptions.find(
    (item: { id: string }) => item.id === 'naist-information-science-2027',
  );
  expect(option).toMatchObject({
    degreeLevel: 'S2',
    subject: 'Technology',
    teachingLanguage: 'English',
    studyMode: 'research',
    roundId: 'naist-ipgp-2027',
    routeId: 'naist-ipgp',
    pastTerms: { year: 2026 },
  });
  expect(option.degreeProgramId).toBeUndefined();
  expect(option.findings.teachingLanguage).toMatchObject({
    confidence: 'confirmed',
    result: 'pass',
    sources: [
      expect.objectContaining({
        checkedAt: '2026-12-30',
        excerpt:
          'NAIST has conventionally offered curriculum that enables students to obtain degrees solely using English.',
      }),
    ],
  });
  expect(option.findings.attendance).toMatchObject({ confidence: 'assumed', result: 'pass' });
  expect(option.findings.attendance.gap).toContain(
    'does not separately label the IPGP entrance exam online',
  );
  const funding = option.findings.fullFunding;
  expect(funding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  expect(funding.assessment.limits).toContain('JPY 48,650–66,650');
  expect(funding.assessment.limits).toContain('JPY 1,650 monthly network fee');
  expect(funding.gap).toContain('JPY 30,000 examination fee');
  expect(funding.assumption).toContain('No NAIST International Scholar award');
  expect(7_900 + 5_100 + 20_000 + 10_000 + 2_000 + 2_000 + 1_650).toBe(48_650);
  const round = card.catalog.rounds.find((item: { id: string }) => item.id === 'naist-ipgp-2027');
  expect(round.applicationWindow).toEqual({ opens: '2026-10-14', closes: '2026-11-13' });
  expect(round.routes[0].id).toBe('naist-ipgp');
  expect(round.verification).toMatchObject({
    status: 'confirmed',
    lastCheckOutcome: 'verified',
    lastCheckedAt: '2026-12-30',
    lastVerifiedAt: '2026-12-30',
  });
  expect(round.routes[0].verification).toEqual(round.verification);
  expect(card.catalog.eligibleUniversities).toContainEqual(
    expect.objectContaining({ id: 'uni-naist' }),
  );
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match).toMatchObject({ id: option.id, label: 'Likely Match', pastYear: 2026 });
    expect(match.findings?.fullFunding).toEqual(funding);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, studyMode: 'coursework' })).toBeUndefined();
    expect(
      studyMatch(summaries, { ...filters, degreeProgramId: 'kaist-msc-data-science' }),
    ).toBeUndefined();
  }
});

test('NUS adds scoped Engineering and ECE Cybersecurity funding inferences without promoting broad unknowns', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'nus-research-scholarship.json'),
  ).json();
  expect(card.catalog.verification).toMatchObject({
    lastCheckedAt: '2026-12-30',
    lastVerifiedAt: '2026-11-16',
  });
  expect(card.catalog.rounds).toBeUndefined();
  expect(card.catalog.studyOptions[0].id).toBe('international-research-masters');
  const shared = card.catalog.sharedFindings;
  expect(shared.subject).toMatchObject({
    confidence: 'unknown',
    sources: expect.arrayContaining([
      expect.objectContaining({
        checkedAt: '2026-12-30',
        excerpt: 'Research Programmes (PhD) in Computer Science and Information Systems',
      }),
    ]),
  });
  expect(shared.teachingLanguage.confidence).toBe('unknown');
  expect(shared.fullFunding.confidence).toBe('unknown');
  expect(shared.fullFunding.gap).toContain('not an explicit denial of full cover');
  expect(shared.fullFunding.gap).toContain('do not guarantee 24 payments');
  expect(shared.fullFunding.gap).toContain(
    'NTU costs prove neither NUS coverage nor a universal shortfall',
  );
  expect(shared.fullFunding.sources[1]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: expect.stringContaining('deducted from the Scholar’s monthly stipend'),
  });
  expect(shared.fullFunding.sources[0].checkedAt).toBe('2026-11-12');
  const scoped = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'cde-engineering-research-masters',
  );
  expect(scoped).toMatchObject({
    degreeLevel: 'S2',
    subject: 'Engineering',
    teachingLanguage: 'English',
    studyMode: 'research',
  });
  expect(scoped.degreeProgramId).toBeUndefined();
  expect(scoped.findings.teachingLanguage).toMatchObject({
    confidence: 'confirmed',
    result: 'pass',
    sources: [
      expect.objectContaining({
        checkedAt: '2026-12-30',
        excerpt: 'The graduate courses are conducted in English.',
      }),
    ],
  });
  const funding = scoped.findings.fullFunding;
  expect(funding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: { basis: 'qualitative', method: 'inference' },
  });
  expect(funding.assessment.limits).toContain('2021');
  expect(funding.assessment.limits).toContain('SGD 193 weekly');
  expect(funding.assessment.limits).toContain('SGD 3,400 exceeds gross stipend by SGD 500');
  expect(funding.assessment.uncheckedCosts).toContain('Unknown amounts are not zero');
  expect(funding.gap).toContain('Priority for this competitive award goes to PhD applicants');
  expect(scoped.findings.attendance.gap).toContain(
    'an explicit in-person requirement abroad would invalidate this assumption',
  );
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  expect(studyMatch(summaries, originalSearch)).toMatchObject({
    id: scoped.id,
    label: 'Likely Match',
  });
  expect(studyMatch(summaries, { ...strictSearch, subject: ['Engineering'] })).toMatchObject({
    id: scoped.id,
    label: 'Likely Match',
  });
  expect(studyMatch(summaries, originalSearch)?.findings?.fullFunding).toEqual(funding);
  const cyber = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'cde-ece-cybersecurity-research-masters',
  );
  expect(cyber).toMatchObject({
    degreeLevel: 'S2',
    studyMode: 'research',
    subject: 'Cybersecurity',
    teachingLanguage: 'English',
  });
  expect(cyber.findings.subject.sources).toContainEqual(
    expect.objectContaining({ checkedAt: '2026-12-30', excerpt: 'Cybersecurity' }),
  );
  expect(cyber.findings.fullFunding).toEqual(funding);
  expect(funding.assumption).toContain('finishes within the two-year scholarship maximum');
  expect(funding.assessment.limits).toContain('A third year is not covered');
  expect(studyMatch(summaries, strictSearch)).toMatchObject({
    id: cyber.id,
    label: 'Likely Match',
  });
  for (const subject of ['Computer Science', 'Information Systems']) {
    expect(studyMatch(summaries, { ...strictSearch, subject: [subject] })).toBeUndefined();
  }
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(
      studyMatch(
        summaries.filter(
          (option: { id: string }) => option.id === 'international-research-masters',
        ),
        filters,
      ),
    ).toBeUndefined();
  }
  expect(
    studyMatch(summaries, { ...originalSearch, degreeProgramId: 'kaist-msc-data-science' }),
  ).toBeUndefined();
});

test('HKBU scopes the conditional AIB technical match without resolving FinTech or shared funding gaps', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'hkbu-international-postgraduate-scholarship.json'),
  ).json();
  expect(card.catalog.verification).toMatchObject({
    status: 'conflicting',
    lastCheckOutcome: 'conflicting',
    lastCheckedAt: '2026-12-31',
  });
  expect(card.catalog.verification.conflicts).toEqual([
    {
      field: 'description',
      previousValue: expect.stringContaining('FinTech eligibility remains disputed.'),
      claims: [
        {
          sourceUrl:
            'https://sa.hkbu.edu.hk/en/sfa/scholarships/academic-scholarships/for-postgraduate-students.html',
          value:
            'IPS applies to the five named business programmes; MSc Finance (FinTech and Financial Analytics) is not listed.',
        },
        {
          sourceUrl:
            'https://mscfinance-fintech.hkbu.edu.hk/admission/scholarships-financial-subsidy.html',
          value:
            'IPS applies to eligible international applicants to MSc Finance (FinTech and Financial Analytics).',
        },
      ],
    },
  ]);
  expect(card.catalog.verification.lastVerifiedAt).toBeUndefined();
  expect(card.catalog.rounds).toBeUndefined();
  const fintech = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'finance-fintech',
  );
  expect(fintech.findings.subject).toMatchObject({
    confidence: 'conflicting',
    sources: [
      expect.objectContaining({ checkedAt: '2026-12-30' }),
      expect.objectContaining({ checkedAt: '2026-12-30' }),
    ],
  });
  expect(fintech.findings.fullFunding.confidence).toBe('conflicting');
  expect(fintech.findings.attendance).toMatchObject({
    confidence: 'unknown',
    sources: expect.arrayContaining([
      expect.objectContaining({
        checkedAt: '2026-12-30',
        excerpt:
          'Qualified applicants will be required to attend an admission interview as part of the selection process.',
      }),
    ]),
  });
  expect(card.catalog.sharedFindings.fullFunding.confidence).toBe('unknown');
  expect(card.catalog.sharedFindings.fullFunding.sources[0].checkedAt).toBe('2026-11-16');
  expect(card.catalog.sharedFindings.fullFunding.gap).toContain('HK$80,000–110,000');
  expect(card.catalog.sharedFindings.fullFunding.gap).toContain(
    'hostel eligibility/access for an HKBU taught postgraduate',
  );
  expect(card.catalog.sharedFindings.fullFunding.sources[2]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: 'Living expenses Approx. HK$50,000',
  });
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  const aib = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'aib-technical-track',
  );
  expect(aib).toMatchObject({
    degreeProgramId: 'hkbu-msc-ai-for-business-technical-track',
    degreeLevel: 'S2',
    destinationCountry: 'hongkong',
    studyMode: 'coursework',
    subject: 'Information Systems',
    teachingLanguage: 'English',
    findings: {
      nationality: { confidence: 'confirmed', countries: ['indonesia'] },
      noPriorTies: { confidence: 'confirmed', result: 'pass' },
      residence: { confidence: 'assumed', result: 'pass' },
      attendance: {
        confidence: 'confirmed',
        steps: [
          { name: 'AIB admission application', presence: 'remote' },
          { name: 'AIB admission interview if shortlisted', presence: 'remote' },
          { name: 'Possible IPS scholarship interview', presence: 'remote' },
        ],
      },
      noDeparture: { confidence: 'assumed', terms: 'checked-silence' },
      fullFunding: {
        confidence: 'assumed',
        result: 'pass',
        assessment: { basis: 'qualitative', method: 'inference' },
      },
    },
  });
  expect(aib.roundId).toBeUndefined();
  expect(aib.routeId).toBeUndefined();
  const funding = aib.findings.fullFunding;
  expect(funding.assessment.knownBudget).toBeUndefined();
  for (const text of [
    'HK$100,000 total',
    'HK$8,000/month',
    'HK$1,500',
    'HK$2,500',
    'actual required stay',
    'unknown 10% administrative-fee scope',
  ]) {
    expect(funding.assumption).toContain(text);
  }
  for (const text of [
    'HK$18,500',
    'HK$57,500 shortfall',
    'HK$30,623.50 shortfall',
    'HK$36,000',
    'not a universal minimum or failure',
  ]) {
    expect(funding.assessment.limits).toContain(text);
  }
  expect(funding.assessment.scope).toContain('Owner-selected Registry programme source priority');
  expect(funding.assessment.scope).toContain('FinTech remains disputed');
  expect(funding.assessment.uncheckedCosts).toContain('remain unchecked, not zero');
  expect(funding.gap).toContain('not a confirmed bill');
  expect(funding.gap).toContain('cash-flow risk, not total-funding failure');
  expect(100000 - (8000 * 12 + 1500)).toBe(2500);
  expect(100000 - (8000 * 10 + 1500)).toBe(18500);
  expect(360000 * 0.1).toBe(36000);
  for (const fact of Object.values(aib.findings) as {
    sources: { checkedAt: string; excerpt: string }[];
  }[]) {
    for (const source of fact.sources) {
      expect(source.checkedAt).toBe('2026-12-31');
      expect(source.excerpt.length).toBeGreaterThan(0);
    }
  }
  const { program } = await Bun.file(
    join(output, 'v2', version, 'programs', aib.degreeProgramId + '.json'),
  ).json();
  expect(program).toMatchObject({
    name: 'Master of Science in AI for Business — Technical-oriented Track',
    subjects: ['Information Systems'],
    level: 'S2',
    teachingLanguages: ['English'],
    studyLocations: ['hongkong'],
    universities: [{ id: 'uni-ror-0145fw131' }],
    scholarships: [{ id: card.id }],
  });
  const summary = summaries.find((option: { id: string }) => option.id === aib.id);
  expect(summary.findings.fullFunding).toEqual(funding);
  expect(summary.findings.residence).toEqual(aib.findings.residence);
  expect(summary.findings.noDeparture).toEqual(aib.findings.noDeparture);
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toMatchObject({ id: aib.id, label: 'Likely Match' });
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(
      studyMatch(
        summaries.filter((option: { id: string }) => option.id !== aib.id),
        filters,
      ),
    ).toBeUndefined();
    expect(
      studyMatch(summaries, { ...filters, degreeProgramId: aib.degreeProgramId }),
    ).toMatchObject({ id: aib.id, label: 'Likely Match' });
  }
  expect(studyMatch(summaries, { ...strictSearch, fullFunding: false })).toMatchObject({
    id: aib.id,
  });
  expect(studyMatch(summaries, { ...strictSearch, subject: ['FinTech'] })).toBeUndefined();
  expect(
    studyMatch(
      summaries.filter((option: { id: string }) => option.id === 'designated-business'),
      { ...originalSearch, fullFunding: false },
    ),
  ).toMatchObject({ id: 'designated-business' });
});

test('Maastricht keeps upfront exceptions visible and matches only on assumed ongoing coverage', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card, opportunity } = await Bun.file(
    join(output, 'v2', version, 'maastricht-university-nl-high-potential.json'),
  ).json();
  expect(card.catalog.providers[0].id).toBe('uni-ror-02jz4aj89');
  expect(card.catalog.providers).toContainEqual(
    expect.objectContaining({
      id: 'nl-education-ministry',
      website: 'https://www.government.nl/ministries/ministry-of-education-culture-and-science',
    }),
  );
  expect(opportunity.description).toContain('Maastricht University Scholarship Fund');
  expect(card.catalog.rounds).toHaveLength(1);
  expect(card.catalog.rounds[0]).toMatchObject({
    id: 'nl-high-potential-2027-28',
    applicationWindow: {
      opens: '2026-10-01',
      closes: { date: '2027-02-01', time: '23:59', timeZone: 'Europe/Amsterdam' },
    },
  });
  expect(card.catalog.rounds[0].eligibility).toContain('before 10 December 2026');
  const option = card.catalog.studyOptions[0];
  expect(option).toMatchObject({
    degreeProgramId: 'maastricht-health-and-digital-transformation',
    degreeLevel: 'S2',
    subject: 'Technology',
    teachingLanguage: 'English',
    roundId: 'nl-high-potential-2027-28',
  });
  expect(option.findings.fullFunding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: {
      basis: 'qualitative',
      method: 'provider-label',
      knownBudget: {
        stipend: 20150,
        mandatoryFees: 0,
        housing: 12480,
        livingExcludingHousing: 7670,
      },
    },
  });
  expect(option.findings.fullFunding.sources[1]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: expect.stringContaining('paid to Maastricht Housing upfront'),
  });
  expect(option.findings.fullFunding.assumption).toContain('pay airfare');
  expect(option.findings.fullFunding.assumption).toContain('EUR 75 upfront cleaning');
  expect(option.findings.fullFunding.assumption).toContain('EUR 100 handling fee');
  expect(option.findings.fullFunding.gap).toContain('first-payout timing');
  expect(option.findings.fullFunding.assessment.limits).toContain('EUR 155 per month');
  expect(option.findings.fullFunding.assessment.knownBudget.limits).toContain('EUR 75 shortfall');
  expect(option.findings.fullFunding.assessment.knownBudget.limits).toContain(
    'not a verified exemption',
  );
  expect(960 + 160 + 60 + 100 + 90 + 125 + 55).toBe(1550);
  expect(20150 - 1550 * 13).toBe(0);
  expect(20150 - (1550 * 13 + 75)).toBe(-75);
  expect(option.findings.residence).toMatchObject({ confidence: 'assumed', result: 'pass' });
  expect(option.findings.residence.assumption).toContain('does not prove your history');
  expect(option.findings.attendance.gap).toContain('MVV');
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match).toMatchObject({ id: option.id, label: 'Likely Match' });
    expect(match.findings?.fullFunding).toEqual(option.findings.fullFunding);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, fullFunding: false })).toMatchObject({
      id: option.id,
      label: 'Likely Match',
    });
  }
});

test('EPOS preserves its Round and country-list gap while separating low and high rent', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'daad-epos.json')).json();
  const [low, high] = card.catalog.studyOptions;
  expect(card.catalog.rounds[0]).toMatchObject({
    id: 'courses-2027-28',
    verification: { lastVerifiedAt: '2026-11-24' },
  });
  expect(low).toMatchObject({
    id: 'stuttgart-geoinformatics',
    roundId: 'courses-2027-28',
    pastTerms: { year: 2026 },
  });
  expect(low.findings.nationality.confidence).toBe('assumed');
  expect(low.findings.nationality.gap).toContain(
    '2027–28 EPOS eligible-country list remains unverified',
  );
  expect(low.findings.residence).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    rule: 'Applicants who have been resident in Germany for longer than 15 months at the application deadline cannot be considered.',
  });
  expect(low.findings.residence.sources[0].checkedAt).toBe('2026-11-24');
  expect(low.findings.noPriorTies.rule).toContain('two years');
  expect(low.findings.attendance.assumption).toContain('Indonesia as your DAAD country of origin');
  expect(low.findings.fullFunding.assessment).toMatchObject({
    basis: 'qualitative',
    method: 'inference',
    knownBudget: { stipend: 5952, housing: 1800, livingExcludingHousing: 3390 },
  });
  expect(low.findings.fullFunding.assessment.limits).toContain('EUR 1,699.50');
  expect(low.findings.fullFunding.sources[0].checkedAt).toBe('2026-11-24');
  expect(high.findings.fullFunding).toMatchObject({ confidence: 'confirmed', result: 'fail' });
  expect(high.findings.fullFunding.assessment.limits).toContain('EUR 100.50 shortfall');
  expect(992 * 18 - ((300 + 150 + 65 + 200 + 150) * 18 + 203.5 + 191.5 * 2)).toBeCloseTo(1699.5);
  expect(992 * 18 - ((400 + 150 + 65 + 200 + 150) * 18 + 203.5 + 191.5 * 2)).toBeCloseTo(-100.5);
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toMatchObject({
      id: low.id,
      label: 'Likely Match',
      pastYear: 2026,
      findings: { residence: low.findings.residence, fullFunding: low.findings.fullFunding },
    });
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(
      studyMatch(
        summaries.filter((option: { id: string }) => option.id === high.id),
        filters,
      ),
    ).toBeUndefined();
  }
});

test('Copenhagen permits a broad historical conditional match without inventing selected Technology courses', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'danish-government-copenhagen.json'),
  ).json();
  const option = card.catalog.studyOptions[0];
  expect(option).toMatchObject({ id: 'selected-masters', pastTerms: { year: 2026 } });
  expect(card.catalog.rounds).toBeUndefined();
  expect(option.degreeProgramId).toBeUndefined();
  for (const key of ['subject', 'teachingLanguage', 'degreeProgramId']) {
    expect(option.findings[key].confidence).toBe('unknown');
    expect(option.findings[key].sources[0]).toMatchObject({
      checkedAt: '2026-12-30',
      excerpt:
        'Each year the University Management will decide which programmes will be awarded scholarships.',
    });
  }
  expect(option.findings.residence).toMatchObject({ confidence: 'assumed', result: 'pass' });
  expect(option.findings.residence.rule).toContain('§9c(1)');
  expect(option.findings.residence.rule).toContain('§9m');
  const funding = option.findings.fullFunding;
  expect(funding.assessment).toMatchObject({
    basis: 'qualitative',
    method: 'inference',
    knownBudget: { stipend: 246950, housing: 72000, livingExcludingHousing: 130800 },
  });
  expect(funding.sources[0].checkedAt).toBe('2026-11-24');
  expect(funding.gap).toContain('two unpaid months');
  expect(funding.assessment.limits).toContain('DKK 44,150');
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  expect(studyMatch(summaries, originalSearch)).toMatchObject({
    label: 'Likely Match',
    pastYear: 2026,
    findings: { residence: option.findings.residence, fullFunding: funding },
  });
  expect(studyMatch(summaries, strictSearch)).toBeUndefined();
  expect(studyMatch(summaries, { ...originalSearch, likely: false })).toBeUndefined();
  expect(
    studyMatch(summaries, {
      ...originalSearch,
      degreeProgramId: 'university-of-copenhagen-msc-computer-science',
    }),
  ).toBeUndefined();
  const { program } = await Bun.file(
    join(output, 'v2', version, 'programs/university-of-copenhagen-msc-computer-science.json'),
  ).json();
  expect(program.scholarships.some((award: { id: string }) => award.id === card.id)).toBe(false);
});

test('Aalborg keeps 2026 terms and publishes only a conditional 2027 low-cost option', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'danish-government-aalborg-university.json'),
  ).json();
  const historical = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'masters-computer-science',
  );
  expect(historical.pastTerms.year).toBe(2026);
  expect(historical.findings.residence.confidence).toBe('unknown');
  expect(historical.findings.fullFunding.assessment.stipend).toBe(269400);
  expect(historical.findings.fullFunding.sources[0].checkedAt).toBe('2026-11-24');
  expect(card.catalog.rounds).toBeUndefined();
  const current = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'masters-computer-science-2027',
  );
  expect(current.findings.residence).toMatchObject({ confidence: 'assumed', result: 'pass' });
  expect(current.findings.residence.rule).toContain('§9c(1)');
  expect(current.findings.residence.rule).toContain('§9m');
  expect(current.findings.residence.rule).toContain('State Education Fund');
  expect(current.findings.residence.assumption).toContain('do not prove your personal status');
  expect(current.findings.residence.sources[0]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: expect.stringContaining('at the time of admission'),
  });
  expect(current.findings.fullFunding.assessment).toMatchObject({
    basis: 'qualitative',
    method: 'inference',
  });
  expect(current.findings.fullFunding.assessment.limits).toContain('DKK 276,000');
  expect(current.findings.fullFunding.gap).toContain('EUR 200');
  expect(current.findings.fullFunding.gap).toContain('might not cover all living expenses');
  expect(current.findings.noDeparture).toMatchObject({
    confidence: 'assumed',
    terms: 'checked-silence',
  });
  expect(3000 + 300 + 200 + 400 + 250 + 2000 + 300 + 2000).toBe(8450);
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    const match = studyMatch(summaries, filters)!;
    expect(match).toMatchObject({ id: current.id, label: 'Likely Match' });
    expect(match.findings?.residence).toEqual(current.findings.residence);
    expect(match.findings?.fullFunding).toEqual(current.findings.fullFunding);
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
  expect(
    studyMatch(summaries, {
      ...strictSearch,
      degreeProgramId: 'university-of-copenhagen-msc-computer-science',
    }),
  ).toBeUndefined();
});

test('residence restrictions never publish a pass from citizenship or application location', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  for (const id of [
    'australia-awards',
    'ares-international-training-scholarship',
    'knight-hennessy',
    'tokyo-global-partner',
  ]) {
    const { card } = await Bun.file(join(output, 'v2', version, id + '.json')).json();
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
  const { card } = await Bun.file(join(output, 'v2', version, 'sparck-ai.json')).json();
  expect(
    card.catalog.studyOptions.find((option: { id: string }) => option.id === 'newcastle-ai-2026')
      .findings.residence,
  ).toMatchObject({
    confidence: 'unknown',
    rule: 'Applicants must be domiciled in one of the listed countries, including Indonesia, at application.',
  });
  const ares = await Bun.file(
    join(output, 'v2', version, 'ares-international-training-scholarship.json'),
  ).json();
  expect(ares.card.catalog.sharedFindings.noPriorTies).toMatchObject({
    confidence: 'confirmed',
    result: 'pass',
  });
});

test('ETH ESOP uses only a disclosed Provider funding assumption for existing ETH-entry options', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'eth-esop.json')).json();
  const funding = card.catalog.sharedFindings.fullFunding;
  expect(funding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: {
      basis: 'qualitative',
      method: 'provider-label',
      place: 'ETH Zurich, Switzerland',
    },
  });
  expect(funding.assessment.limits).toContain('CHF 13,500');
  expect(funding.assessment.limits).toContain('CHF 12,000');
  expect(funding.assessment.limits).toContain('2024');
  expect(funding.assessment.uncheckedCosts).toContain('non-tuition fees');
  expect(funding.sources[0]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt:
      'The scholarship covers the full study and living costs during the Master’s degree course.',
  });
  expect(card.catalog.studyOptions).toHaveLength(6);
  expect(
    card.catalog.studyOptions.every((option: { roundId: string }) => option.roundId === '2027'),
  ).toBe(true);
  expect(
    card.catalog.studyOptions.find(
      (option: { id: string }) => option.id === 'cyber-security-eth-entry',
    ).degreeProgramId,
  ).toBe('eth-zurich-msc-cyber-security');
  expect(card.catalog.rounds).toHaveLength(1);
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toMatchObject({
      label: 'Likely Match',
      findings: { fullFunding: funding },
    });
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
});

test('Gates keeps the nine-month MPhil and different-year funding amounts only as Likely Matches', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(join(output, 'v2', version, 'gates-cambridge.json')).json();
  const option = card.catalog.studyOptions.find(
    (option: { id: string }) => option.id === 'computer-science-2027',
  );
  expect(option.roundId).toBe('international-2027');
  expect(card.catalog.rounds.map((round: { id: string }) => round.id).sort()).toEqual([
    'international-2027',
    'us-2027',
  ]);
  expect(option.findings.teachingLanguage.confidence).toBe('assumed');
  expect(option.findings.teachingLanguage.sources[2].url).toContain('2026-27.pdf');
  const funding = option.findings.fullFunding;
  expect(funding).toMatchObject({
    confidence: 'assumed',
    result: 'pass',
    assessment: { basis: 'qualitative', method: 'provider-label' },
  });
  for (const amount of ['£23,152', '2026–27', '£17,364', '£15,525', '2027–28', '£500'])
    expect(funding.assessment.limits).toContain(amount);
  expect(funding.assessment.limits).toContain('not extra funding');
  expect(funding.gap).toContain('Bench fees');
  expect(funding.sources[0]).toMatchObject({
    checkedAt: '2026-12-30',
    excerpt: 'A Gates Cambridge Scholarship covers the full cost of studying at Cambridge.',
  });
  expect(card.catalog.sharedFindings.attendance.gap).toContain('in-person');
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toMatchObject({
      id: option.id,
      label: 'Likely Match',
      findings: { fullFunding: funding },
    });
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
  }
});

test('SI separates city budgets and preserves historical inputs, exact residence rules and unresolved cutoffs', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'si-global-professionals.json'),
  ).json();
  expect(card.catalog.verification.lastVerifiedAt).toBe('2026-11-26');
  expect(card.catalog.rounds.map((round: { id: string }) => round.id)).toEqual(['2027']);
  const residence = card.catalog.sharedFindings.residence;
  expect(residence).toMatchObject({ confidence: 'assumed', result: 'pass' });
  for (const term of [
    'two cumulative years',
    'August 2027',
    'EU/EEA',
    'DAC ODA',
    'do not prove',
    '3,000',
    '1–7 February',
  ])
    expect(residence.assumption).toContain(term);
  expect(residence.rule).toContain('Moldovans');
  expect(residence.rule).toContain('Ukrainians');
  expect(residence.gap).toContain('HTTP 403');
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  for (const id of ['hj-mu107-2027', 'hj-mu110-2027', 'kau-80969-2027']) {
    const option = card.catalog.studyOptions.find((option: { id: string }) => option.id === id);
    const funding = option.findings.fullFunding;
    expect(funding).toMatchObject({
      confidence: 'assumed',
      result: 'pass',
      assessment: { basis: 'qualitative', method: 'inference' },
    });
    if (id === 'kau-80969-2027') {
      expect(funding.assessment.place).toContain('Karlstad');
      expect(funding.assessment.limits).toContain('SEK 10,728');
      expect(funding.assessment.knownBudget).toMatchObject({
        stipend: 288000,
        housing: 117600,
        livingExcludingHousing: 138144,
        taxes: 0,
        mandatoryFees: 0,
      });
      expect(funding.sources[0].checkedAt).toBe('2026-11-26');
    } else {
      expect(funding.assessment.place).toContain('Jönköping');
      expect(funding.assessment.limits).toContain('SEK 4,000–5,600');
      expect(funding.assessment.uncheckedCosts).toContain('SEK 850');
      expect(funding.assessment.knownBudget).toBeUndefined();
    }
    const scoped = summaries.filter((item: { id: string }) => item.id === id);
    for (const filters of [originalSearch, strictSearch]) {
      expect(studyMatch(scoped, filters)).toMatchObject({
        id,
        label: 'Likely Match',
        findings: { residence, fullFunding: funding },
      });
      expect(studyMatch(scoped, { ...filters, likely: false })).toBeUndefined();
    }
  }
  const business = summaries.filter((item: { id: string }) => item.id === 'hj-mu114-2027');
  expect(studyMatch(business, originalSearch)).toBeUndefined();
  expect(studyMatch(business, { ...strictSearch, fullFunding: false })).toBeUndefined();
});

test('IYT matches only its scoped PoliTO annual funding estimate and preserves broad funding gaps', async () => {
  const { entries, version } = await Bun.file(join(output, 'v2/discovery.json')).json();
  const { card } = await Bun.file(
    join(output, 'v2', version, 'invest-your-talent-italy.json'),
  ).json();
  expect(card.catalog.verification.lastVerifiedAt).toBe('2026-11-16');
  expect(card.catalog.rounds.map((round: { id: string }) => round.id)).toEqual(['2026-27']);
  const option = card.catalog.studyOptions[0];
  expect(option).toMatchObject({ id: 'listed-technology-masters', pastTerms: { year: 2026 } });
  expect(option.degreeProgramId).toBeUndefined();
  expect(option.findings.fullFunding.confidence).toBe('unknown');
  expect(option.findings.fullFunding.gap).toContain('EUR 10,800');
  expect(option.findings.fullFunding.gap).toContain('Three months have no separate payment');
  expect(option.findings.fullFunding.sources[0].checkedAt).toBe('2026-12-30');
  const residence = card.catalog.sharedFindings.residence;
  expect(residence).toMatchObject({ confidence: 'assumed', result: 'pass' });
  expect(residence.assumption).toContain('permanently resident in Indonesia');
  expect(residence.assumption).toContain('do not prove');
  expect(residence.sources[0].excerpt).toContain('permanently resident there');
  expect(card.catalog.sharedFindings.noDeparture).toMatchObject({
    confidence: 'assumed',
    terms: 'checked-silence',
  });
  const summaries = entries.find((entry: { id: string }) => entry.id === card.id).card
    .catalogSummary.studyOptions;
  const polito = card.catalog.studyOptions.find(
    (item: { id: string }) => item.id === 'polito-computer-engineering-2026',
  );
  expect(polito).toMatchObject({
    roundId: '2026-27',
    degreeProgramId: 'polito-computer-engineering-english',
    pastTerms: { year: 2026 },
  });
  const funding = polito.findings.fullFunding;
  expect(funding).toMatchObject({
    result: 'pass',
    confidence: 'assumed',
    assessment: {
      basis: 'qualitative',
      method: 'inference',
      knownBudget: {
        currency: 'EUR',
        stipend: 10800,
        tuition: 0,
        tuitionWaiver: 0,
        housing: 4800,
        livingExcludingHousing: 4952,
        mandatoryFees: 277.46,
        taxes: 0,
      },
    },
  });
  expect(funding.assumption).toContain('published estimates cover your ordinary costs');
  expect(funding.assessment.scope).toContain('October 2026–September 2027 only');
  expect(funding.assessment.limits).toContain('20 January 2027');
  expect(
    funding.sources.some((source: { excerpt?: string }) => source.excerpt?.includes('€70.46')),
  ).toBe(true);
  const budget = funding.assessment.knownBudget;
  expect(
    budget.stipend - budget.housing - budget.livingExcludingHousing - budget.mandatoryFees,
  ).toBeCloseTo(770.54, 2);
  const broad = summaries.filter((item: { id: string }) => item.id === option.id);
  for (const filters of [originalSearch, strictSearch]) {
    expect(studyMatch(summaries, filters)).toMatchObject({
      id: polito.id,
      label: 'Likely Match',
      findings: { residence, fullFunding: funding },
    });
    expect(studyMatch(broad, filters)).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, likely: false })).toBeUndefined();
    expect(studyMatch(summaries, { ...filters, fullFunding: false })).toMatchObject({
      label: 'Likely Match',
      findings: { residence },
    });
    expect(
      studyMatch(summaries, { ...filters, degreeProgramId: polito.degreeProgramId }),
    ).toMatchObject({ id: polito.id });
  }
  expect(
    studyMatch(summaries, {
      ...strictSearch,
      fullFunding: false,
      degreeProgramId: 'eth-zurich-msc-computer-science',
    }),
  ).toBeUndefined();
});
