import { chooseCatalogOption } from './catalog-picker';
import { expect } from '@playwright/test';
import { chooseDestination, test } from './fixtures/public/fixtures';
import { publish } from './fixtures/public/control';

test.beforeAll(async () => {
  await publish('catalog');
});
test.afterAll(async () => {
  await publish('restore');
});

for (const width of [1440, 390]) {
  test(`IYT shows its scoped annual Full Funding estimate before Save: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const search =
      '/explore?type=scholarship&q=Invest&degree=S2&country=italy&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
    const award = page.getByRole('article', { name: 'Invest Your Talent in Italy', exact: true });
    await page.goto(search);
    await expect(award).toHaveCount(0);
    await page.goto(search + '&likely=true');
    await expect(award).toContainText('Likely Match');
    await expect(award).toContainText('Computer Engineering (English-taught pathway)');
    await expect(award).toContainText('published estimates cover your ordinary costs');
    await page.goto(
      search + '&likely=true&subject=Technology&teachingLanguage=English&noDeparture=true',
    );
    await expect(award).toContainText('permanently resident in Indonesia');
    await expect(award).toContainText('do not prove your permanent residence');
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('Residence rules: assumed');
    await expect(detail).toContainText('Full Funding: qualitative assumption');
    await expect(detail).toContainText('October 2026–September 2027 only');
    await expect(detail).toContainText('two calendar-year SSN insurance payments');
    await expect(detail).toContainText('Stipend: 10,800');
    await expect(detail).toContainText('Mandatory fees: 277.46');
    await expect(detail).toContainText('Housing: 4,800');
    await expect(detail).toContainText('Living costs excluding housing: 4,952');
    await expect(detail).toContainText('not guaranteed housing or whole-degree funding');
    await expect(detail).toContainText('20 January 2027');
    await expect(detail).not.toContainText('No legal residence required:');
    await page.keyboard.press('Escape');
    await page.goto(search + '&likely=true&degreeProgramId=polito-computer-engineering-english');
    await expect(award).toContainText('Likely Match');
    await page.goto(search + '&likely=true&degreeProgramId=eth-zurich-msc-computer-science');
    await expect(award).toHaveCount(0);
  });
}

for (const [program, name, subject] of [
  [
    'eth-zurich-msc-cyber-security',
    'ETH Excellence Scholarship & Opportunity Programme',
    'Cybersecurity',
  ],
  [
    'keio-international-graduate-program-advanced-science-and-technology-masters',
    'Keio Design the Future Award',
    'Informatics',
  ],
  [
    'peking-university-computer-science-and-technology-masters-beijing',
    'Beijing Government Scholarship at Peking University',
    'Computer Science',
  ],
] as const) {
  test(
    'a supported named course keeps its subject and Technology match: ' + program,
    async ({ page }) => {
      const search = '/explore?type=scholarship&likely=true&degree=S2&degreeProgramId=' + program;
      for (const field of ['', '&subject=Technology', '&subject=' + encodeURIComponent(subject)]) {
        await page.goto(search + field);
        await expect(page.getByRole('article', { name, exact: true })).toContainText(
          'Likely Match',
        );
      }
    },
  );
}

for (const width of [1440, 390]) {
  test(`CSC CSU funding stays conditional and cannot bypass departure terms: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const original =
      '/explore?type=scholarship&q=Chinese+Government+Scholarship&degree=S2&country=china' +
      '&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
    const award = page.getByRole('article', {
      name: 'Chinese Government Scholarship',
      exact: true,
    });
    await page.goto(original);
    await expect(award).toHaveCount(0);
    await page.goto(original + '&likely=true');
    await expect(award).toContainText('Likely Match');
    await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
    await expect(award).toContainText('CNY 500');
    await page.goto(
      original + '&likely=true&subject=Technology&teachingLanguage=English&noDeparture=true',
    );
    await expect(award).toHaveCount(0);
    await page.goto(original + '&likely=true&subject=Technology&teachingLanguage=English');
    await expect(award).toContainText('Likely Match');
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('Full Funding: qualitative assumption');
    await expect(detail).toContainText('Scholarship departure terms: unknown');
    await expect(detail).toContainText('residence-permit guidance');
    await expect(detail).not.toContainText('International travel is explicitly not covered');
    await expect(
      detail.getByRole('link', { name: 'intl.csu.edu.cn · checked 2026-12-29' }).first(),
    ).toHaveAttribute('href', 'https://intl.csu.edu.cn/info/1143/4045.htm');
  });
}

test('PKU Type A retains its English tuition and application-fee gaps', async ({ page }) => {
  const original =
    '/explore?type=scholarship&q=Beijing+Government&degree=S2&country=china' +
    '&applyFrom=indonesia&noPriorTies=true&fullFunding=true&likely=true';
  for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
    await page.goto(original + filters);
    await expect(
      page.getByRole('article', {
        name: 'Beijing Government Scholarship at Peking University',
        exact: true,
      }),
    ).toHaveCount(0);
  }
  await page.goto(original + '&detail=pku-beijing-government-scholarship');
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Full Funding: unknown');
  await expect(detail).toContainText('CNY 50,000 annual tuition');
  await expect(detail).toContainText('CNY 800 application fee is non-refundable');
  await expect(detail).toContainText('Types B/C cannot inherit Type A living support');
});

test('Xiamen funding does not bypass unresolved local access or Technology coverage', async ({
  page,
}) => {
  const original =
    '/explore?type=scholarship&q=Xiamen&degree=S2&country=china' +
    '&applyFrom=indonesia&noPriorTies=true&fullFunding=true&likely=true';
  for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
    await page.goto(original + filters);
    await expect(
      page.getByRole('article', { name: 'Xiamen MOFCOM Scholarship-CSC', exact: true }),
    ).toHaveCount(0);
  }
  await page.goto(original + '&detail=xiamen-mofcom-scholarship-csc');
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Full Funding: qualitative assumption');
  await expect(detail).toContainText('not a promise of 24 payments');
  await expect(detail).toContainText('civil-service nomination');
  await expect(detail).toContainText('return-service agreements remain unverified');
  await expect(detail).toContainText('21 Xiamen');
  await expect(
    detail.getByRole('link', { name: 'corpu.kemkes.go.id · checked 2026-12-29' }).first(),
  ).toHaveAttribute(
    'href',
    'https://corpu.kemkes.go.id/b/china-scholarship-council-csc-2026-upqexqf7',
  );
});

test('POSCO match shows its scoped funding and application-access limits', async ({ page }) => {
  const original =
    '/explore?type=scholarship&q=POSCO+Global&degree=S2&country=korea' +
    '&applyFrom=indonesia&noPriorTies=true&fullFunding=true&likely=true';
  await page.goto(original + '&detail=posco-global-scholarship');
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Full Funding: qualitative assumption');
  await expect(detail).toContainText('online or on-site interview or a written test');
  await expect(detail).toContainText('22 monthly living allowances, not 24');
  await expect(detail).toContainText('23,000,000');
  await expect(detail).toContainText('875,600');
  await expect(detail).toContainText('Personal upfront funds may be needed');
  await expect(detail).toContainText('February–December 2027');
  await expect(detail).toContainText('concurrent external scholarships');
  await expect(
    detail.getByRole('link', { name: 'postf.org · checked 2026-12-30' }).first(),
  ).toBeVisible();
});

test('ADB–JSP remains available to browse but fails the departure filter', async ({ page }) => {
  const search = '/explore?type=scholarship&q=ADB';
  await page.goto(search);
  const award = page.getByRole('article', { name: 'ADB–Japan Scholarship Program' });
  await award.getByRole('button', { name: 'View details' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    'return home and work there for at least two years',
  );
  await page.goto(search + '&noDeparture=true&likely=true');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

test('disputed Indonesian access excludes DAAD even with Likely Matches enabled', async ({
  page,
}) => {
  await page.goto(
    '/explore?type=scholarship&q=All+Academic+Disciplines&likely=true&detail=daad-all-disciplines',
  );
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Indonesian citizenship: conflicting');
  await expect(detail).toContainText('ISIC includes Indonesia');
  await expect(
    detail.getByRole('link', { name: 'jadibeasiswa.id · checked 2026-12-29' }),
  ).toHaveAttribute('href', 'https://jadibeasiswa.id/beasiswa-daad/');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('status')).toHaveText('0 opportunities');
});

for (const width of [1440, 390]) {
  test(`DAAD STEM exposes its historical residence and budget assumptions before Save: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const original =
      '/explore?type=scholarship&q=STEM&degree=S2&country=region-europe' +
      '&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
    const award = page.getByRole('article', {
      name: 'Study Scholarships for STEM Disciplines',
      exact: true,
    });
    await page.goto(original);
    await expect(award).toHaveCount(0);
    for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
      await page.goto(original + '&likely=true' + filters);
      await expect(award).toContainText('Likely Match · 2026 terms');
      await expect(award).toContainText(
        'resident in Germany for longer than 15 months at the application deadline',
      );
      await expect(award).toContainText('Initial cash');
      await expect(award).toContainText('Indonesia as your DAAD country of origin');
      await expect(award).toContainText('six-month example does not establish all 24 months');
    }
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('Residence rules: assumed');
    await expect(detail).toContainText('STEM master’s 2027–28');
    await expect(detail).toContainText('No new application or extension is confirmed');
    await expect(
      detail.getByRole('link', { name: 'www.stw-saarland.de · checked 2026-12-29' }).first(),
    ).toHaveAttribute('href', 'https://www.stw-saarland.de/en/living/guckelsberg-dormitory/');
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await award.getByRole('checkbox').check();
    await page.getByRole('searchbox').fill('Clarendon');
    await page
      .getByRole('article', { name: 'Clarendon Scholarships', exact: true })
      .getByRole('checkbox')
      .check();
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const comparison = page.getByRole('dialog');
    const conditions = comparison.getByRole('row').filter({
      has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }),
    });
    await expect(conditions).toContainText(
      'resident in Germany for longer than 15 months at the application deadline',
    );
    await expect(conditions).toContainText('Initial cash');
    await expect(conditions).toContainText('Indonesia as your DAAD country of origin');
    await expect(
      comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('STEM applicants abroad must still meet the stated Indonesian-origin application assumption', async ({
  page,
}) => {
  const search =
    '/explore?type=scholarship&q=STEM&degree=S2&subject=Technology' +
    '&teachingLanguage=English&noPriorTies=true&fullFunding=true&noDeparture=true';
  const award = page.getByRole('article', {
    name: 'Study Scholarships for STEM Disciplines',
    exact: true,
  });
  for (const applyFrom of ['france', 'germany']) {
    await page.goto(search + '&applyFrom=' + applyFrom);
    await expect(award).toHaveCount(0);
    await page.goto(search + '&likely=true&applyFrom=' + applyFrom);
    await expect(award).toContainText('Likely Match');
    await expect(award).toContainText('Indonesia as your DAAD country of origin');
    await expect(award).toContainText(
      'remote steps do not establish application-country eligibility',
    );
    await expect(award).toContainText('obtaining your last degree there by the funding start');
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('This condition also applies if you currently live abroad');
    await expect(detail).toContainText('does not establish access through that foreign country');
    await expect(
      detail.getByRole('link', { name: 'www.daad.de · checked 2026-12-29' }).first(),
    ).toHaveAttribute(
      'href',
      'https://www.daad.de/en/studying-in-germany/scholarships/information-for-scholarship-applicants/',
    );
  }
});

test('MOFA assumed nationality does not bypass unknown mission rules despite affordable dorm costs', async ({
  page,
}) => {
  const original =
    '/explore?type=scholarship&q=MOFA&degree=S2&country=taiwan' +
    '&applyFrom=indonesia&noPriorTies=true&fullFunding=true&likely=true';
  for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
    await page.goto(original + filters);
    await expect(
      page.getByRole('article', { name: 'MOFA Taiwan Scholarship', exact: true }),
    ).toHaveCount(0);
  }
  await page.goto(original + '&detail=mofa-taiwan-scholarship');
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Indonesian citizenship: assumed');
  await expect(detail).toContainText(
    'MOFA accepts Indonesian candidates under its special-consideration provision',
  );
  await expect(detail).toContainText('mission may decline discretionary consideration');
  await expect(detail).toContainText(
    'no applicable Indonesian MOFA submission or attendance rules',
  );
  await expect(detail).toContainText('NT$4,316');
  await expect(detail).toContainText('not year-round coverage or proof of a funded English course');
  await expect(
    detail.getByRole('link', { name: 'law.mofa.gov.tw · checked 2026-12-29' }).first(),
  ).toHaveAttribute('href', 'https://law.mofa.gov.tw/EngLawContent.aspx?id=54&lan=E');
});

for (const width of [1440, 390]) {
  for (const [id, name, query, warning, source, checkedAt] of [
    [
      'hkust-asian-future-leaders',
      'HKUST Asian Future Leaders Scholarship Program',
      'HKUST',
      'maximum HKD 279,120 annual MPhil package',
      'https://fytgs.hkust.edu.hk/scholarships/asian-future-leaders-scholarship-program',
      '2026-12-29',
    ],
    [
      'ulsan-mcsl-research-funding',
      'University of Ulsan MCSL research funding',
      'MCSL',
      'does not prove 24 stipend payments',
      'https://mcsl.ulsan.ac.kr/opportunities',
      '2026-12-29',
    ],
    [
      'kaist-global-presidential-scholarship',
      'KAIST Global Presidential Scholarship',
      'KAIST+Global+Presidential',
      'Four regular semesters do not establish 24 paid months',
      'https://admission.kaist.ac.kr/intl-graduate/FinancialSupport/Scholarship/KAISTScholarship/',
      '2026-12-30',
    ],
    [
      'postech-aim-research-assistantship',
      'POSTECH AIM Lab Research Assistantship',
      'POSTECH+AIM',
      'minimum KRW 1,500,000 monthly living support',
      'https://www.studyinkorea.go.kr/en/search/universityInfo.do?tab=univ-basic-info&univCd=100400',
      '2026-12-30',
    ],
    [
      'mext',
      'Japanese Government (MEXT) Scholarship',
      'MEXT',
      'JPY 30,000 examination fee',
      'https://www.naist.jp/en/international_students/prospective_students/financial_support/mext_international_priority_graduate_programs.html',
      '2026-12-30',
    ],
    [
      'posco-global-scholarship',
      'POSCO Global Scholarship in Korea',
      'POSCO+Global',
      '22 monthly living allowances, not 24',
      'https://postf.org/en/asia/abroad/business',
      '2026-12-30',
    ],
  ] as const) {
    test(`${id} shows its scoped funding assumptions before Save: ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const original =
        '/explore?type=scholarship&q=' +
        query +
        '&degree=S2&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
      const award = page.getByRole('article', { name, exact: true });
      await page.goto(original);
      await expect(award).toHaveCount(0);
      for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
        await page.goto(original + '&likely=true' + filters);
        await expect(award).toContainText('Likely Match');
        await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
        await expect(award).toContainText(warning);
      }
      if (id === 'ulsan-mcsl-research-funding') {
        await expect(award).toContainText('2026 terms');
        await expect(award).toContainText('Confirm MCSL placement');
        await expect(award).toContainText('application and bank charges are applicant-paid');
      } else if (id === 'postech-aim-research-assistantship') {
        await expect(award).toContainText('2026 terms');
        await expect(award).toContainText('modified 9 December 2026');
        await expect(award).toContainText('Remote department evaluation remains an assumption');
        await expect(award).toContainText('No individual AIM MS offer');
      } else if (id === 'posco-global-scholarship') {
        await expect(award).toContainText('reviewed terms state no explicit exclusion');
        await expect(award).toContainText('remote interviews are not guaranteed');
        await expect(award).toContainText('An explicit in-person requirement would invalidate it');
        await expect(award).toContainText('low-cost graduate housing');
      } else if (id === 'mext') {
        await expect(award).toContainText('2026 terms');
        await expect(award).toContainText('NAIST Information Science');
        await expect(award).toContainText(
          'does not separately label the IPGP entrance exam online',
        );
      } else if (id === 'kaist-global-presidential-scholarship') {
        await expect(award).toContainText('2023 costs, not current prices');
        await expect(award).toContainText(
          'interview mode and current Data Science intake instructions remain unverified',
        );
        await expect(award).not.toContainText('2026 terms');
      } else {
        await expect(award).toContainText('remote access for every selection stage');
        await expect(award).toContainText('73,160 shortfall');
        await expect(award).not.toContainText('2026 terms');
      }
      await page.reload();
      await expect(award).toContainText(warning);
      await award.getByRole('button', { name: 'View details', exact: true }).click();
      const detail = page.getByRole('dialog');
      await expect(detail).toContainText('Full Funding: qualitative assumption');
      await expect(detail).toContainText('Funding coverage is assumed; costs remain unchecked.');
      await expect(detail).toContainText(warning);
      if (id === 'postech-aim-research-assistantship') {
        await expect(detail).toContainText('modified 9 December 2026');
        await expect(detail).toContainText('No individual AIM MS offer');
      }
      if (id === 'posco-global-scholarship') {
        await expect(detail).toContainText('reviewed terms state no explicit exclusion');
        await expect(detail).toContainText('remote interviews are not guaranteed');
        await expect(detail).toContainText('An explicit in-person requirement would invalidate it');
      }
      await expect(
        detail
          .getByRole('link', { name: new URL(source).hostname + ' · checked ' + checkedAt })
          .and(detail.locator('a[href="' + source + '"]'))
          .first(),
      ).toHaveAttribute('href', source);
      await expect(
        detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await award.getByRole('checkbox').check();
      await page.getByRole('searchbox').fill('Clarendon');
      await page
        .getByRole('article', { name: 'Clarendon Scholarships', exact: true })
        .getByRole('checkbox')
        .check();
      await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
      const comparison = page.getByRole('dialog');
      const conditions = comparison.getByRole('row').filter({
        has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }),
      });
      await expect(conditions).toContainText(
        'Funding coverage is assumed; costs remain unchecked.',
      );
      await expect(conditions).toContainText(warning);
      if (id === 'postech-aim-research-assistantship') {
        await expect(conditions).toContainText('modified 9 December 2026');
        await expect(conditions).toContainText('No individual AIM MS offer');
      }
      if (id === 'posco-global-scholarship') {
        await expect(conditions).toContainText('reviewed terms state no explicit exclusion');
        await expect(conditions).toContainText('remote interviews are not guaranteed');
        await expect(conditions).toContainText(
          'An explicit in-person requirement would invalidate it',
        );
      }
      await expect(
        comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
}

test('the original search keeps real evidence, historical terms and application location distinct', async ({
  page,
}) => {
  await page.goto('/explore?type=scholarship');
  const filters = page.getByRole('button', { name: 'Filters', exact: true });
  const apply = page.getByRole('button', { name: 'Apply filters' });
  await filters.click();
  await expect(page.getByRole('button', { name: 'Remove Indonesia', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Include Likely Matches' })).not.toBeChecked();
  await chooseCatalogOption(page, 'Degree level', 'Master’s');
  await chooseCatalogOption(page, 'Subject or group', 'Technology');
  await chooseCatalogOption(page, 'Teaching language', 'English');
  await page.getByLabel('Exclude required prior foreign ties', { exact: true }).check();
  await page.getByRole('checkbox', { name: 'Full Funding', exact: true }).check();
  await page.getByLabel('No scholarship requirement to leave', { exact: true }).check();
  await chooseDestination(page, 'Singapore');
  for (const destination of [
    'Japan',
    'South Korea',
    'China',
    'Taiwan',
    'Hong Kong SAR',
    'United Kingdom',
    'Europe',
    'Malaysia',
    'Australia',
  ]) {
    await chooseDestination(page, destination);
  }
  await apply.click();
  const search = page.url();
  const gks = page.getByRole('article', { name: 'Global Korea Scholarship', exact: true });
  await expect(gks).toHaveCount(0);
  await expect(page.getByRole('article').filter({ hasText: 'Likely Match' })).toHaveCount(0);
  await filters.click();
  await page.getByRole('checkbox', { name: 'Include Likely Matches' }).check();
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await page.getByRole('searchbox').fill('Global Korea Scholarship');
  await expect(gks).toContainText('Likely Match · 2026 terms');
  const erasmus = page.getByRole('article', { name: 'Erasmus Mundus Joint Masters', exact: true });
  await gks.getByRole('button', { name: 'View details' }).click();
  const detail = page.getByRole('region', { name: 'Likely Match' });
  await expect(detail).toContainText('Master of Science in Data Science');
  await expect(detail).toContainText('2026 graduate call · Indonesia embassy track');
  await expect(detail).toContainText('2026 terms · No new application confirmed');
  await expect(detail).toContainText('Full Funding: supported estimate');
  await expect(detail).toContainText('Stipend: 8,280,000');
  await expect(detail).toContainText('Housing: 700,000');
  await expect(detail).toContainText('Living costs excluding housing: 4,650,000');
  await expect(detail).toContainText('Residence rules: confirmed');
  await expect(detail).toContainText('The embassy has not confirmed the interview location');
  await expect(
    detail.getByRole('link', { name: 'mo.kaist.ac.kr · checked 2026-11-16' }),
  ).toHaveAttribute('href', /2026-Fall.pdf$/);
  await expect(detail).toContainText('Indonesian citizenship: confirmed');
  await expect(detail).toContainText('No required prior foreign ties: confirmed');
  await expect(detail).toContainText('Interview if required: in person in Indonesia');
  await expect(detail).toContainText(
    'Check immigration rules, employment conditions and work rights separately.',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox').fill('Erasmus Mundus');
  await expect(erasmus).toContainText('Likely Match');
  await expect(erasmus).not.toContainText('2026 terms');
  await erasmus.getByRole('button', { name: 'View details' }).click();
  const current = page.getByRole('region', { name: 'Likely Match', exact: true });
  await expect(current).toContainText('EDISS EMJM 2027–29 offer');
  await expect(current).toContainText('Eligible field, no course verified');
  await expect(current).not.toContainText('No new application confirmed');
  await page.keyboard.press('Escape');
  await filters.click();
  await chooseCatalogOption(page, 'Apply from', 'Japan');
  await apply.click();
  await expect(page).toHaveURL(/applyFrom=(?:japan|%5B%22japan%22%5D)/);
  await page.getByRole('searchbox').fill('Global Korea Scholarship');
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('q') === 'Global Korea Scholarship' &&
      url.searchParams.get('applyFrom') === '["japan"]',
  );
  await expect(
    page.getByRole('heading', { name: 'No opportunities match these filters.', exact: true }),
  ).toBeVisible();
  await expect(gks).toHaveCount(0);
  await page.getByRole('searchbox').fill('Erasmus Mundus');
  await expect(erasmus).toContainText('Likely Match');
  await erasmus.getByRole('button', { name: 'View details' }).click();
  await expect(current).toContainText('Residence rules: confirmed');
  await expect(current).toContainText('Studyinfo submission and uploaded documents: remote');
  await expect(current).toContainText('Indonesian citizenship: confirmed');
  await page.keyboard.press('Escape');
  for (const [id, name, reason] of [
    [
      'adb-jsp',
      'ADB–Japan Scholarship Program',
      'return home and work there for at least two years',
    ],
    ['chevening', 'Chevening Scholarship', 'return home for at least two years'],
    [
      'daad-all-disciplines',
      'Study Scholarships – Master Studies for All Academic Disciplines',
      'Indonesian citizenship: conflicting',
    ],
  ] as const) {
    await page.goto(search + '&likely=true&q=' + encodeURIComponent(name) + '&detail=' + id);
    await expect(page.getByRole('dialog')).toContainText(reason);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('article', { name, exact: true })).toHaveCount(0);
  }
});

test('unresolved Asian award criteria stay out of Full Funding searches', async ({ page }) => {
  for (const [id, name, query, gap, scope] of [
    [
      'tokyo-global-partner',
      'Tokyo Global Partner Scholarship Program',
      'Tokyo+Global',
      'completion of selection from Indonesia',
      '',
    ],
    [
      'hkbu-international-postgraduate-scholarship',
      'HKBU International Postgraduate Scholarships',
      'HKBU+International',
      'possible online scholarship interview does not prove this separate step is remote',
      '&subject=FinTech',
    ],
  ] as const) {
    const original =
      '/explore?type=scholarship&q=' +
      query +
      '&degree=S2&applyFrom=indonesia&noPriorTies=true&fullFunding=true' +
      scope;
    const award = page.getByRole('article', { name, exact: true });
    for (const filters of [
      '',
      '&likely=true',
      '&likely=true&teachingLanguage=English&noDeparture=true' +
        (scope ? '' : '&subject=Technology'),
    ]) {
      await page.goto(original + filters);
      await expect(award).toHaveCount(0);
    }
    await page.goto(original + '&likely=true&detail=' + id);
    await expect(page.getByRole('dialog')).toContainText(gap);
    if (id === 'hkbu-international-postgraduate-scholarship') {
      await expect(page.getByRole('dialog')).toContainText('HK$80,000–110,000');
      await expect(page.getByRole('dialog')).toContainText(
        'hostel eligibility/access for an HKBU taught postgraduate',
      );
    }
    await page.keyboard.press('Escape');
    await expect(award).toHaveCount(0);
  }
});

for (const width of [1440, 390]) {
  test(`HKBU AIB shows its low-cost conditions before Save, not a confirmed award: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const original =
      '/explore?type=scholarship&q=HKBU+International&degree=S2&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
    const award = page.getByRole('article', {
      name: 'HKBU International Postgraduate Scholarships',
      exact: true,
    });
    const track = 'Master of Science in AI for Business — Technical-oriented Track';
    const conditions = [
      'HK$100,000 total allowance',
      'HK$8,000/month estimate includes rent',
      'HK$1,500 known fees leaves HK$2,500 before unchecked costs',
      'actual required stay, obtainable housing, ordinary spending, fees and all uncovered costs fit HK$100,000',
      'unknown 10% administrative-fee scope',
      'No fee exemption, room or stay duration is guaranteed',
    ];
    await page.goto(original);
    await expect(award).toHaveCount(0);
    for (const extra of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
      await page.goto(original + extra);
      await expect(award).toHaveCount(0);
      await page.goto(original + extra + '&likely=true');
      await expect(award).toContainText('Likely Match');
      await expect(award).toContainText(track);
      await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
      for (const condition of conditions) await expect(award).toContainText(condition);
    }
    await page.reload();
    await expect(award).toContainText(track);
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    const match = detail.getByRole('region', { name: 'Likely Match', exact: true });
    await expect(match).toContainText(track);
    await expect(match).toContainText('Full Funding: qualitative assumption');
    for (const condition of conditions) await expect(match).toContainText(condition);
    await expect(match).toContainText(
      'HK$36,000 would break the low-cost cases; it is not a confirmed bill',
    );
    await expect(match).toContainText('HK$57,500 shortfall');
    await expect(match).toContainText('HK$30,623.50 shortfall');
    await expect(match).toContainText('Owner-selected Registry programme source priority');
    await expect(match).toContainText('FinTech remains disputed');
    await expect(match).toContainText('AIB admission interview if shortlisted: remote');
    await expect(match).toContainText('Possible IPS scholarship interview: remote');
    await expect(match).toContainText(
      'Check immigration rules, employment conditions and work rights separately.',
    );
    await expect(
      match.getByRole('link', { name: 'ar.hkbu.edu.hk · checked 2026-12-31' }).first(),
    ).toHaveAttribute(
      'href',
      'https://ar.hkbu.edu.hk/tpg-admissions/programmes/master-of-science-msc-in-ai-for-business',
    );
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await award.getByRole('checkbox').check();
    await page.getByRole('searchbox').fill('Clarendon');
    await page
      .getByRole('article', { name: 'Clarendon Scholarships', exact: true })
      .getByRole('checkbox')
      .check();
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const comparison = page.getByRole('dialog');
    const assumptions = comparison
      .getByRole('row')
      .filter({ has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }) });
    await expect(assumptions).toContainText(track);
    await expect(assumptions).toContainText('Funding coverage is assumed; costs remain unchecked.');
    for (const condition of conditions) await expect(assumptions).toContainText(condition);
    await expect(
      comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('NUS distinguishes its ECE Cybersecurity match from the broad Engineering option', async ({
  page,
}) => {
  const search =
    '/explore?type=scholarship&q=NUS+Research&degree=S2&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
  const award = page.getByRole('article', { name: 'NUS Research Scholarship', exact: true });
  await page.goto(search);
  await expect(award).toHaveCount(0);
  await page.goto(search + '&likely=true');
  await expect(award).toContainText('Likely Match');
  await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
  await expect(award).toContainText('one CDE Engineering research master');
  await expect(award).toContainText('Remote department assessment is not guaranteed');
  await page.goto(
    search + '&likely=true&subject=Technology&teachingLanguage=English&noDeparture=true',
  );
  await expect(award).toContainText('Likely Match');
  await award.getByRole('button', { name: 'View details', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Cybersecurity');
  await expect(page.getByRole('dialog')).toContainText('A third year is not covered');
  await page.keyboard.press('Escape');
  await page.goto(
    search + '&likely=true&subject=Engineering&teachingLanguage=English&noDeparture=true',
  );
  await expect(award).toContainText('Likely Match');
  await award.getByRole('button', { name: 'View details', exact: true }).click();
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Full Funding: qualitative assumption');
  await expect(detail).toContainText('2021 monthly essentials');
  await expect(detail).toContainText('SGD 193 weekly');
  await expect(detail).toContainText('SGD 3,400 exceeds gross stipend by SGD 500');
  await expect(detail).toContainText('Unknown amounts are not zero');
  await expect(detail).toContainText('Priority for this competitive award goes to PhD applicants');
  await expect(detail).toContainText('Eligible field, no course verified');
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
});

test('MEXT keeps its Kyoto funding evidence separate from unresolved course access', async ({
  page,
}) => {
  const search =
    '/explore?type=scholarship&q=MEXT&degree=S2&applyFrom=indonesia&noPriorTies=true&noDeparture=true';
  const award = page.getByRole('article', {
    name: 'Japanese Government (MEXT) Scholarship',
    exact: true,
  });
  await page.goto(search);
  await expect(award).toHaveCount(0);
  await page.goto(search + '&likely=true');
  await expect(award).toContainText('Likely Match');
  await expect(award).toContainText(
    'Return airfare is conditional on returning, not an order to leave',
  );
  await award.getByRole('button', { name: 'View details', exact: true }).click();
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Full Funding: unknown');
  await expect(detail).toContainText(
    'Interview at the Japanese Embassy in Jakarta: in person in Indonesia',
  );
  await expect(detail).toContainText('This finding grants no immigration or work rights');
  await page.keyboard.press('Escape');
  await page.goto(search + '&likely=true&fullFunding=true&subject=Engineering&detail=mext');
  await expect(detail).toContainText('JPY 51,000');
  await expect(detail).toContainText(
    'No programme-specific selection path from Indonesia is verified',
  );
  await expect(detail).toContainText('Do not add rent again');
  await page.keyboard.press('Escape');
  await page.goto(search + '&likely=true&fullFunding=true');
  await expect(award).toContainText('Likely Match · 2026 terms');
  await expect(award).toContainText('NAIST Information Science');
});

for (const width of [1440, 390]) {
  test(`Maastricht discloses applicant-paid exceptions before Save: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const search =
      '/explore?type=scholarship&q=Maastricht&degree=S2&country=region-europe&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
    const award = page.getByRole('article', {
      name: 'Maastricht University NL-High Potential Scholarship',
      exact: true,
    });
    for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
      await page.goto(search + filters);
      await expect(award).toHaveCount(0);
      await page.goto(search + filters + '&likely=true');
      await expect(award).toContainText('Likely Match');
      await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
      await expect(award).toContainText('pay airfare');
      await expect(award).toContainText('EUR 75 upfront cleaning');
      await expect(award).toContainText('EUR 100 handling fee');
      await expect(award).toContainText('first-payout timing');
    }
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('Ministry of Education, Culture and Science');
    await expect(detail).toContainText('Maastricht University Scholarship Fund');
    await expect(detail).toContainText('MSc Health and Digital Transformation');
    await expect(detail).toContainText('Full Funding: qualitative assumption');
    await expect(detail).toContainText('EUR 75 shortfall');
    await expect(detail).toContainText('before 10 December 2026');
    await expect(detail).toContainText('SEPA account');
    await expect(detail).toContainText('not a verified exemption');
    await expect(detail.getByRole('link', { name: 'www.government.nl' }).first()).toHaveAttribute(
      'href',
      'https://www.government.nl/ministries/ministry-of-education-culture-and-science',
    );
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await award.getByRole('checkbox').check();
    await page.getByRole('searchbox').fill('Clarendon');
    await page
      .getByRole('article', { name: 'Clarendon Scholarships', exact: true })
      .getByRole('checkbox')
      .check();
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const comparison = page.getByRole('dialog');
    const conditions = comparison.getByRole('row').filter({
      has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }),
    });
    await expect(conditions).toContainText('EUR 75 upfront cleaning');
    await expect(conditions).toContainText('EUR 100 handling fee');
    await expect(conditions).toContainText('pay airfare');
    await expect(conditions).toContainText('first-payout timing');
    await expect(
      comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toBeVisible();
  });
}

test('EPOS exposes historical low-rent, residence and country-of-origin assumptions', async ({
  page,
}) => {
  const search =
    '/explore?type=scholarship&q=Development-Related&degree=S2&country=region-europe&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
  const award = page.getByRole('article', {
    name: 'Development-Related Postgraduate Courses (EPOS)',
    exact: true,
  });
  await page.goto(search);
  await expect(award).toHaveCount(0);
  for (const filters of ['', '&subject=Technology&teachingLanguage=English&noDeparture=true']) {
    await page.goto(search + '&likely=true' + filters);
    await expect(award).toContainText('Likely Match · 2026 terms');
    await expect(award).toContainText('15 months');
    await expect(award).toContainText('country of origin');
    await expect(award).toContainText('eligible-country list remains unverified');
    await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
  }
  await award.getByRole('button', { name: 'View details', exact: true }).click();
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('EUR 1,699.50');
  await expect(detail).toContainText('EUR 100.50 shortfall');
  await expect(detail).toContainText('two years of relevant work');
  await expect(detail).toContainText('does not establish immigration or work permission');
  await expect(
    detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
  ).toBeVisible();
});

test('Copenhagen keeps its broad conditional result out of English Technology and named-course searches', async ({
  page,
}) => {
  const search =
    '/explore?type=scholarship&q=University+of+Copenhagen&degree=S2&country=region-europe&applyFrom=indonesia&noPriorTies=true&fullFunding=true';
  const award = page.getByRole('article', {
    name: 'Danish Government Scholarship at the University of Copenhagen',
    exact: true,
  });
  await page.goto(search);
  await expect(award).toHaveCount(0);
  await page.goto(search + '&likely=true');
  await expect(award).toContainText('Likely Match · 2026 terms');
  await expect(award).toContainText('State Educational Grant and Loan Scheme');
  await expect(award).toContainText('two unpaid months');
  await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
  await award.getByRole('button', { name: 'View details', exact: true }).click();
  const detail = page.getByRole('dialog');
  await expect(detail).toContainText('Computer Science scholarship selection remains unknown');
  await expect(detail).toContainText('DKK 44,150');
  await expect(
    detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  for (const filters of [
    '&subject=Technology&teachingLanguage=English&noDeparture=true',
    '&degreeProgramId=university-of-copenhagen-msc-computer-science',
  ]) {
    await page.goto(search + '&likely=true' + filters);
    await expect(award).toHaveCount(0);
  }
});

for (const width of [1440, 390]) {
  test(`Aalborg shows exact residence conditions and 2027 cost warnings before Save: ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const search =
      '/explore?q=Aalborg&degree=S2&country=region-europe&applyFrom=indonesia&noPriorTies=true&fullFunding=true&subject=Technology&teachingLanguage=English&noDeparture=true';
    const award = page.getByRole('article', {
      name: 'Danish Government Scholarship at Aalborg University',
      exact: true,
    });
    await page.goto(search);
    await expect(award).toHaveCount(0);
    await page.goto(search + '&likely=true');
    await expect(award).toContainText('Likely Match');
    await expect(award).toContainText('State Education Fund');
    await expect(award).toContainText('do not prove your personal status');
    await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
    await expect(award).toContainText('EUR 200');
    await expect(award).toContainText('might not cover all living expenses');
    await page.reload();
    await expect(award).toContainText('§9m');
    await page.goto(search + '&likely=true&type=scholarship');
    await expect(award).toContainText('EUR 200');
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    const match = detail.getByRole('region', { name: 'Likely Match', exact: true });
    await expect(match).toContainText('Residence rules: assumed');
    await expect(match).toContainText('2027 entrants');
    await expect(match).toContainText('This finding grants no immigration or work rights');
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await award.getByRole('checkbox').check();
    await page.getByRole('searchbox').fill('Clarendon');
    await page
      .getByRole('article', { name: 'Clarendon Scholarships', exact: true })
      .getByRole('checkbox')
      .check();
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const comparison = page.getByRole('dialog');
    const conditions = comparison
      .getByRole('row')
      .filter({ has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }) });
    await expect(conditions).toContainText('State Education Fund');
    await expect(conditions).toContainText('EUR 200');
    await expect(
      comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toBeVisible();
  });
}

for (const [query, name, course, limits] of [
  [
    'Gates',
    'Gates Cambridge Scholarship',
    '',
    ['£23,152', '2026–27', '£15,525', '2027–28', 'in-person'],
  ],
  [
    'SI+Scholarship',
    'SI Scholarship for Global Professionals',
    'jonkoping-university-msc-cybersecurity',
    ['Råslätt', 'SEK 850', '3,000', 'DAC ODA'],
  ],
  [
    'SI+Scholarship',
    'SI Scholarship for Global Professionals',
    'karlstad-university-msc-information-systems',
    ['SEK 10,728', 'Karlstad', '3,000', 'DAC ODA'],
  ],
] as const) {
  test(`European funding assumptions remain scoped before saving: ${query} ${course}`, async ({
    page,
  }) => {
    const search =
      '/explore?type=scholarship&q=' +
      query +
      '&degree=S2&country=region-europe&applyFrom=indonesia&noPriorTies=true&fullFunding=true&subject=Technology&teachingLanguage=English&noDeparture=true' +
      (course ? '&degreeProgramId=' + course : '');
    const award = page.getByRole('article', { name, exact: true });
    await page.goto(search);
    await expect(award).toHaveCount(0);
    await page.goto(search + '&likely=true');
    await expect(award).toContainText('Likely Match');
    await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    const match = detail.getByRole('region', { name: 'Likely Match', exact: true });
    for (const limit of limits) await expect(match).toContainText(limit);
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
  });
}

for (const width of [1440, 390]) {
  test(`ETH shows its qualitative funding limits before saving: ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const search =
      '/explore?q=ETH+Excellence&degree=S2&country=region-europe&applyFrom=indonesia&noPriorTies=true&fullFunding=true&subject=Technology&teachingLanguage=English&noDeparture=true';
    const award = page.getByRole('article', {
      name: 'ETH Excellence Scholarship & Opportunity Programme',
      exact: true,
    });
    await page.goto(search);
    await expect(award).toHaveCount(0);
    await page.goto(search + '&likely=true');
    await expect(award).toContainText('Likely Match');
    await expect(award).toContainText('Funding coverage is assumed; costs remain unchecked.');
    await expect(award).toContainText('CHF 13,500');
    await award.getByRole('button', { name: 'View details', exact: true }).click();
    const detail = page.getByRole('dialog');
    await expect(detail).toContainText('2024');
    await expect(detail).toContainText('Swiss account');
    await expect(
      detail.getByRole('button', { name: 'Save & start a plan', exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await award.getByRole('checkbox').check();
    await page.getByRole('searchbox').fill('Clarendon');
    await page
      .getByRole('article', { name: 'Clarendon Scholarships', exact: true })
      .getByRole('checkbox')
      .check();
    await page.getByRole('button', { name: 'Compare (2)', exact: true }).click();
    const comparison = page.getByRole('dialog');
    const conditions = comparison
      .getByRole('row')
      .filter({ has: page.getByRole('rowheader', { name: 'Match and assumptions', exact: true }) });
    await expect(conditions).toContainText('CHF 13,500');
    await expect(conditions).toContainText('Funding coverage is assumed; costs remain unchecked.');
    await expect(
      comparison.getByRole('button', { name: 'Save choices & continue', exact: true }),
    ).toBeVisible();
  });
}

test('Spärck cannot borrow Southampton funding for the Newcastle coursework route', async ({
  page,
}) => {
  const search =
    '/explore?type=scholarship&q=Sp%C3%A4rck&degree=S2&subject=Technology&teachingLanguage=English' +
    '&country=uk&applyFrom=indonesia&noPriorTies=true&fullFunding=true&noDeparture=true&likely=true';
  await page.goto(search);
  const award = page.getByRole('article', { name: 'Spärck AI Scholarship', exact: true });
  await expect(award).toContainText('Likely Match · 2026 terms');
  await award.getByRole('button', { name: 'View details' }).click();
  const match = page.getByRole('region', { name: 'Likely Match', exact: true });
  await expect(match).toContainText('Southampton');
  await expect(match).toContainText('Full Funding: supported estimate');
  await expect(
    match.getByText('2026 entry · university-managed applications · Newcastle', { exact: true }),
  ).toHaveCount(0);
  await page.goto(search + '&studyMode=coursework&detail=sparck-ai');
  const assessments = page.getByRole('region', { name: 'Funding Assessment', exact: true });
  const newcastle = assessments.filter({
    has: page.getByText('2026 entry · university-managed applications · Newcastle', {
      exact: true,
    }),
  });
  await expect(newcastle).toContainText('Residence rules: unknown');
  await expect(newcastle).toContainText('Full Funding: unknown');
  await expect(newcastle).toContainText(
    'Application location and Indonesian citizenship do not prove this condition.',
  );
  await page.keyboard.press('Escape');
  await expect(award).toHaveCount(0);
});
