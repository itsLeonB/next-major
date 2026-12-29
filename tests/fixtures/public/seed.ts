import { cp, rename } from 'node:fs/promises';
import { join } from 'node:path';

// Replace the whole scratch input, including generated files from any earlier build.
export async function seedCatalog(scratch: string, features: boolean) {
  const root = join(scratch, 'assets/catalog');
  await rename(root, join(scratch, 'original-catalog'));
  for (const fixture of [
    'catalog-rounds',
    'degree-programs',
    'funding',
    'study-matches',
    'study-options',
  ]) {
    await cp('tests/fixtures/' + fixture, root, { recursive: true });
  }
  const write = (path: string, record: object) =>
    Bun.write(join(root, path + '.yaml'), Bun.YAML.stringify(record, null, 2));
  const evidence = (url: string) => ({ status: 'unconfirmed', sourceUrls: [url] });
  const confirmed = (url: string, lastCheckedAt = '2026-12-03') => ({
    status: 'confirmed',
    sourceUrls: [url],
    officialSourceUrls: [url],
    lastCheckedAt,
  });
  const provider = (id: string, name: string, country: string, facts = {}) => {
    const website = `https://${id}.example/`;
    return write(`providers/${id}`, {
      name,
      country,
      website,
      verification: evidence(website),
      ...facts,
    });
  };
  const award = (id: string, name: string, country: string, facts = {}) => {
    const website = `https://study.example/${id}`;
    return write(`scholarships/${id}/opportunity`, {
      name,
      website,
      primaryProvider: 'study-fund',
      destinations: [country],
      levels: ['S2'],
      description: `Graduate study with the ${name}.`,
      funding: 'Tuition',
      applicationMethod: 'separate-application',
      verification: evidence(website),
      ...facts,
    });
  };
  await provider('study-fund', 'Study Fund', 'indonesia');
  await provider('asian-development-bank', 'Asian Development Bank', 'japan');
  await award('adb-jsp', 'ADB–Japan Scholarship Program', 'japan', {
    primaryProvider: 'asian-development-bank',
    logo: 'provider-adb-jsp',
    funding: 'Study and travel grants',
    description: 'Development-related master’s at Asia-Pacific partner institutions.',
  });
  await award('atlas', 'Atlas Japan Award', 'japan', { funding: 'Research allowance' });
  await award('australia-awards', 'Australia Awards Scholarships — Indonesia', 'australia', {
    funding: 'Tuition and travel',
  });
  await award('djarum-plus', 'Djarum Beasiswa Plus', 'indonesia', { levels: ['S1'] });
  await award('daad-epos', 'Development-Related Postgraduate Courses (EPOS)', 'germany');
  await award('mext', 'Japanese Government (MEXT) Scholarship', 'japan', {
    logo: 'mext.png',
    levels: ['S1', 'S2', 'S3'],
    applicationMethod: 'nomination',
    description: 'Apply through an embassy or a university for a Japanese government scholarship.',
    website: 'https://www.studyinjapan.go.jp/en/planning/scholarships/mext-scholarships/',
  });
  await award('tokyo', 'Tokyo Undergraduate Scholarship', 'japan', { levels: ['S1'] });

  const office =
    'https://www.gov.uk/government/organisations/foreign-commonwealth-development-office';
  await provider('fcdo', 'Foreign, Commonwealth & Development Office', 'uk', {
    website: office,
    verification: confirmed(office),
  });
  await provider('csc', 'Commonwealth Scholarship Commission in the UK', 'uk', {
    description: 'Provides UK government scholarships.',
  });
  await award('chevening', 'Chevening Scholarship', 'uk', {
    primaryProvider: 'fcdo',
    logo: 'chevening.png',
    description: 'A fully funded one-year master’s degree.',
    funding: 'Full funding',
    website: 'https://www.chevening.org/scholarship/indonesia/',
    verification: confirmed('https://www.chevening.org/scholarships/'),
  });
  await award('commonwealth-masters', 'Commonwealth Master’s Scholarships', 'uk', {
    primaryProvider: 'csc',
    additionalProviders: ['fcdo'],
    applicationMethod: 'nomination',
    // Planner tests save this award; public tests cover missing eligibility evidence.
    studyOptions: features
      ? undefined
      : [{ id: 'nomination', degreeLevel: 'S2', destinationCountry: 'uk' }],
  });
  await provider('greenwich', 'University of Greenwich', 'uk', {
    university: {},
    description: 'Chevening partner university',
  });
  const rankings = (qs: number, the: number) =>
    Object.entries({ qs, the }).map(([system, rank]) => ({
      system,
      rank: String(rank),
      rankNumber: rank,
      year: 2027,
      source: `https://ranking.example/${system}/${rank}`,
    }));
  await provider('oxford-university', 'University of Oxford', 'uk', {
    university: { city: 'Oxford', rankings: rankings(4, 1) },
    logo: 'oxford.png',
    website: 'https://www.ox.ac.uk/admissions',
    description: 'Explore graduate study at Oxford.',
  });
  const guide = 'https://www.ox.ac.uk/admissions/graduate/application-guide';
  await write('admissions/oxford-graduate/opportunity', {
    name: 'Oxford graduate admissions',
    primaryProvider: 'oxford-university',
    levels: ['S2', 'S3'],
    destinations: ['uk'],
    website: guide,
    verification: evidence(guide),
    description: 'Use the standard graduate application process.',
  });
  const sources = [{ url: guide, checkedAt: '2025-10-01' }];
  const pass = { confidence: 'confirmed', result: 'pass', sources };
  await award('clarendon', 'Clarendon Scholarships', 'uk', {
    primaryProvider: 'oxford-university',
    eligibleNationalities: [],
    eligibleUniversities: ['oxford-university'],
    relatedAdmissions: ['oxford-graduate'],
    applicationMethod: 'automatic-consideration',
    studyOptions: [
      {
        id: 'masters',
        degreeLevel: 'S2',
        destinationCountry: 'uk',
        pastTerms: {
          year: 2025,
          assumption: 'The rules still apply.',
          gap: 'Check this year’s guide.',
          sources,
        },
        findings: {
          nationality: { ...pass, countries: [] },
          residence: { ...pass, rule: 'No residence rules.' },
          attendance: { ...pass, steps: [{ name: 'Application', presence: 'remote' }] },
        },
      },
    ],
  });

  if (!features) {
    const sources = [{ url: 'https://study.example/conditional-terms', checkedAt: '2026-10-04' }];
    const pass = { confidence: 'confirmed', result: 'pass', sources };
    for (const id of ['conditional-label', 'conditional-budget']) {
      await award(
        id,
        id === 'conditional-label' ? 'Conditional Label Award' : 'Conditional Budget Award',
        'germany',
        {
          studyOptions: [
            {
              id: 'technology',
              degreeLevel: 'S2',
              destinationCountry: 'germany',
              subject: 'Technology',
              teachingLanguage: 'English',
              findings: {
                nationality: { ...pass, countries: ['indonesia'] },
                attendance: { ...pass, steps: [{ name: 'Application', presence: 'remote' }] },
                residence: {
                  confidence: 'assumed',
                  result: 'pass',
                  sources:
                    id === 'conditional-label'
                      ? [
                          {
                            url: 'https://study.example/conditional-residence',
                            checkedAt: '2026-10-05',
                          },
                        ]
                      : sources,
                  rule: 'Applicants must not have lived in Germany for more than 15 months.',
                  assumption: 'You have not lived in Germany for more than 15 months.',
                  gap: 'Your residence history is not checked.',
                },
                degreeLevel: pass,
                destinationCountry: pass,
                subject: pass,
                teachingLanguage: pass,
                noDeparture: { ...pass, terms: 'explicit' },
                fullFunding:
                  id === 'conditional-label'
                    ? {
                        confidence: 'assumed',
                        result: 'pass',
                        sources: [
                          {
                            url: 'https://study.example/conditional-funding',
                            checkedAt: '2026-10-06',
                          },
                        ],
                        assumption:
                          'The Provider’s full scholarship label covers tuition, housing and ordinary living costs.',
                        gap: 'Cost amounts and support for the full course duration are not checked.',
                        assessment: {
                          basis: 'qualitative',
                          method: 'provider-label',
                          claim: 'A full scholarship for eligible master’s study.',
                          scope: 'Technology master’s study in Germany',
                          place: 'Germany',
                          period: '2026 terms',
                          limits: 'Award selection and renewal are separate conditions.',
                          uncheckedCosts:
                            'Tuition, housing, ordinary living costs and full course duration.',
                        },
                      }
                    : {
                        ...pass,
                        assessment: {
                          place: 'Berlin',
                          period: '2026 academic year',
                          currency: 'EUR',
                          limits: 'One Student without dependants.',
                          stipend: 18000,
                          tuitionWaiver: 0,
                          tuition: 1000,
                          mandatoryFees: 500,
                          taxes: 500,
                          housing: 8000,
                          livingExcludingHousing: 6000,
                        },
                      },
              },
            },
          ],
        },
      );
    }
  }

  // Distinct recommended, name, QS and THE orders, plus a partial last page.
  await provider('coastal', 'Coastal College', 'usa', { university: { rankings: rankings(3, 2) } });
  await provider('mit', 'Massachusetts Institute of Technology (MIT)', 'usa', {
    university: { city: 'Cambridge', rankings: rankings(1, 3) },
    logo: 'qs-massachusetts-institute-technology-mit.jpg',
  });
  await provider('north', 'North Academy', 'usa', { university: { rankings: rankings(2, 1) } });
  await provider('valley', 'Alpine Institute', 'usa', { university: {} });
  for (let i = 1; i <= 13; i++) {
    const number = String(i).padStart(2, '0');
    await provider(`west-${number}`, `West College ${number}`, 'canada', { university: {} });
  }

  const round = (id: string, year: string, name: string, url: string, facts: object) =>
    write(`scholarships/${id}/rounds/${year}`, {
      name,
      officialExistenceSources: [url],
      verification: confirmed(url),
      ...facts,
    });
  const period = (name: string, start: string | object, end: string | object) => ({
    name,
    period: { start, end },
  });
  for (const [id, name, start, end] of [
    ['summer', 'Summer Award', '2026-08-20', '2026-08-24'],
    ['september', 'September Award', '2026-09-09', '2026-09-27'],
    ['winter', 'Winter Award', '2026-11-01', '2026-11-30'],
    ['spring', 'Spring Award', '2027-03-01', '2027-03-31'],
    ['year-end', 'Year End Award', '2026-12-01', '2027-03-15'],
  ] as const) {
    await award(id, name, 'indonesia');
    await round(id, 'annual', name, 'https://study.example/' + id, {
      milestones: [period(name + ' applications', start, end)],
    });
  }
  const kip = 'https://kip-kuliah.kemdiktisaintek.go.id/';
  await award('kip-kuliah', 'KIP Kuliah', 'indonesia', {
    website: kip,
    logo: 'provider-kip-kuliah',
  });
  await round('kip-kuliah', '2026', 'KIP Kuliah 2026', kip, {
    milestones: [
      period('KIP Kuliah — account registration', '2026-02-03', '2026-11-01'),
      period('KIP Kuliah — SNBP route selection', '2026-02-10', '2026-02-18'),
      period(
        'KIP Kuliah — UTBK-SNBT route selection',
        { date: '2026-03-25', time: '15:30', timeZone: 'Asia/Jakarta' },
        { date: '2026-04-07', time: '14:30', timeZone: 'Asia/Jakarta' },
      ),
    ],
  });
  const lpdp = 'https://lpdp.kemenkeu.go.id/beasiswa/kebijakan-umum/';
  await award('lpdp', 'Beasiswa LPDP', 'indonesia', { website: lpdp, logo: 'provider-lpdp' });
  await round('lpdp', '2026-2', 'LPDP 2026 second round', lpdp, {
    milestones: [period('LPDP — second-round applications', '2026-06-30', '2026-07-31')],
  });
  await award('tanoto-teladan', 'TELADAN — Tanoto Foundation', 'indonesia', {
    logo: 'provider-tanoto-teladan',
  });
  await round(
    'tanoto-teladan',
    '2027',
    'TELADAN 2027',
    'https://www.tanotofoundation.org/teladan-2027/',
    { milestones: [period('TELADAN 2027 — applications', '2026-07-01', '2026-09-07')] },
  );
  await award('si-global-professionals', 'SI Scholarship for Global Professionals', 'sweden');
  const closes = { date: '2027-02-24', time: '14:59', timeZone: 'CET' };
  await round(
    'si-global-professionals',
    '2027',
    'SI Global Professionals 2027',
    'https://study.example/si',
    {
      applicationWindow: { opens: '2027-02-08', closes },
      milestones: [
        period('SI — master’s application before scholarship', '2026-10-16', '2027-01-15'),
        period('SI Global Professionals — scholarship applications', '2027-02-08', closes),
      ],
    },
  );
  await award('chinese-government-scholarship', 'Chinese Government Scholarship', 'china');
  const notice = 'https://www.isd.pku.edu.cn/en/detail.php?id=819';
  await round('chinese-government-scholarship', '2026', 'Graduate Program 2026', notice, {
    routes: [
      {
        id: 'type-b',
        name: 'PKU Type B',
        verification: confirmed(notice, '2026-11-29'),
        milestones: [
          { name: 'CSC submission deadline (end of day in Beijing)', date: '2026-03-17' },
        ],
      },
    ],
  });
  await award('eiffel', 'France Excellence Eiffel', 'france');
  await round('eiffel', '2027', 'Eiffel 2027', 'https://study.example/eiffel', {
    milestones: [{ name: 'Eiffel submission deadline', date: '2027-01-06' }],
  });
  await round('atlas', '2027', 'Atlas 2027', 'https://study.example/atlas', {
    milestones: [{ name: 'Interview', date: '2027-04-16' }],
  });
}
