import { expect, test } from 'bun:test';
import { canAttend } from '../../src/features/catalog/eligibility';
import { catalogSearch, type PublicOpportunity } from '../../src/features/catalog/source';
import { studyMatch } from '../../src/features/catalog/study-match';
import { discover } from '../../src/features/catalog/discovery';
import { evaluateTeachingLanguage } from '../../src/features/catalog/teaching-language';
import type { OptionSummary } from '../../src/features/catalog/yaml-source';

const option: OptionSummary = {
  id: 'computing',
  degreeLevel: 'S2',
  destinationCountry: 'uk',
  subject: 'Computer Science',
  requiredPresence: ['remote', ['indonesia', 'france']],
  confidence: {
    nationality: 'confirmed',
    residence: 'confirmed',
    attendance: 'confirmed',
    subject: 'confirmed',
    destinationCountry: 'confirmed',
  },
  language: {
    locations: [{ country: 'uk', languages: ['English'], provenance: 'own', sourceUrls: [] }],
    historicalLanguages: ['English'],
    blocked: false,
    requiresLikely: false,
    confidence: 'confirmed',
    evidence: [],
  },
};
const card: PublicOpportunity = {
  id: 'award',
  name: 'Award',
  provider: 'College',
  type: 'scholarship',
  countryID: 'uk',
  country: 'United Kingdom',
  levels: ['S2'],
  funding: '',
  fundingTag: '',
  summary: '',
  cardSummary: '',
  requirements: [],
  url: 'https://college.example/',
  logoLabel: '',
  logoPath: '',
  catalogSummary: {
    kind: 'scholarship',
    destinations: ['uk'],
    destinationsComplete: true,
    providerCountries: ['uk'],
    language: option.language,
    studyOptions: [option],
  },
};

test('parses legacy scalar URLs, defaults, explicit clears and duplicate choices', () => {
  expect(catalogSearch.parse({})).toMatchObject({
    applyFrom: ['indonesia'],
    subject: [],
    teachingLanguage: [],
  });
  expect(
    catalogSearch.parse({
      applyFrom: 'france',
      subject: 'Technology',
      teachingLanguage: 'English',
    }),
  ).toMatchObject({
    applyFrom: ['france'],
    subject: ['Technology'],
    teachingLanguage: ['English'],
  });
  expect(catalogSearch.parse({ applyFrom: [], subject: '', teachingLanguage: '' })).toMatchObject({
    applyFrom: [],
    subject: [],
    teachingLanguage: [],
  });
  expect(catalogSearch.parse({ applyFrom: [], subject: [], teachingLanguage: [] })).toMatchObject({
    applyFrom: [],
    subject: [],
    teachingLanguage: [],
  });
  expect(
    catalogSearch.parse({
      applyFrom: ['france', 'indonesia', 'france'],
      subject: ['Technology', 'Technology'],
      teachingLanguage: ['French', 'English', 'French'],
    }),
  ).toMatchObject({
    applyFrom: ['france', 'indonesia'],
    subject: ['Technology'],
    teachingLanguage: ['French', 'English'],
  });
});

for (const invalid of [null, false, 42, {}, ['indonesia', 42], ['unknown'], '', ['']]) {
  test(`invalid application countries keep the safe default: ${JSON.stringify(invalid)}`, () => {
    expect(catalogSearch.parse({ applyFrom: invalid }).applyFrom).toEqual(['indonesia']);
  });
}
for (const invalid of [null, false, 42, {}, ['English', 42], [''], 'x'.repeat(101)]) {
  test(`invalid text choices clear safely: ${JSON.stringify(invalid)}`, () => {
    expect(catalogSearch.parse({ subject: invalid, teachingLanguage: invalid })).toMatchObject({
      subject: [],
      teachingLanguage: [],
    });
  });
}

test('OR choices combine across filters only within one Study Option', () => {
  const filters = catalogSearch.parse({
    applyFrom: ['germany', 'france'],
    subject: ['Finance', 'Technology'],
    teachingLanguage: ['French', 'English'],
    country: 'france',
    moreCountries: ['uk'],
  });
  expect(studyMatch([option], filters)?.id).toBe('computing');
  const french = {
    ...option,
    id: 'french',
    subject: 'Finance' as const,
    language: {
      ...option.language,
      locations: [
        { country: 'uk', languages: ['French'], provenance: 'own' as const, sourceUrls: [] },
      ],
      historicalLanguages: ['French'],
    },
  };
  const incompatible = { ...filters, subject: ['Technology'], teachingLanguage: ['French'] };
  expect(studyMatch([option, french], incompatible)).toBeUndefined();
  expect(
    discover(incompatible, undefined, [
      {
        ...card,
        catalogSummary: { ...card.catalogSummary!, studyOptions: [option, french] },
      },
    ]).total,
  ).toBe(0);
});

test('one application country must satisfy every attendance step', () => {
  const split = { ...option, requiredPresence: [['indonesia'], ['france']] };
  const filters = catalogSearch.parse({ applyFrom: ['indonesia', 'france'] });
  expect(canAttend(split, filters.applyFrom)).toBe(false);
  expect(studyMatch([split], filters)).toBeUndefined();
  expect(
    canAttend(
      { ...option, requiredPresence: [['indonesia', 'france'], ['france']] },
      filters.applyFrom,
    ),
  ).toBe(true);
  expect(canAttend({ ...option, requiredPresence: undefined }, filters.applyFrom)).toBe(false);
});

test('clearing application country removes attendance only, never nationality or residence', () => {
  const filters = catalogSearch.parse({ applyFrom: [] });
  const unknownAttendance = {
    ...option,
    requiredPresence: undefined,
    confidence: {
      ...option.confidence,
      attendance: undefined,
    },
  };
  expect(studyMatch([unknownAttendance], catalogSearch.parse({}))).toBeUndefined();
  expect(studyMatch([unknownAttendance], filters)).toMatchObject({ label: 'Confirmed Match' });
  expect(studyMatch([unknownAttendance], filters)?.activeConditions).not.toContain('attendance');
  for (const key of ['nationality', 'residence'] as const) {
    const blocked = {
      ...unknownAttendance,
      confidence: { ...unknownAttendance.confidence, [key]: undefined },
    };
    expect(studyMatch([blocked], { ...filters, likely: true })).toBeUndefined();
    expect(
      discover(filters, undefined, [
        {
          ...card,
          catalogSummary: { ...card.catalogSummary!, studyOptions: [blocked] },
        },
      ]).total,
    ).toBe(0);
  }
  const assumedResidence = {
    ...unknownAttendance,
    confidence: {
      ...unknownAttendance.confidence,
      residence: 'assumed' as const,
    },
  };
  expect(studyMatch([assumedResidence], filters)).toBeUndefined();
  expect(studyMatch([assumedResidence], { ...filters, likely: true })?.label).toBe('Likely Match');
});

test('destination and any selected language must match at the same location', () => {
  const language = {
    ...option.language,
    locations: [
      { country: 'uk', languages: ['English'], provenance: 'country' as const, sourceUrls: [] },
      { country: 'france', languages: ['French'], provenance: 'country' as const, sourceUrls: [] },
    ],
  };
  const filters = catalogSearch.parse({
    country: 'france',
    teachingLanguage: ['English', 'German'],
  });
  expect(evaluateTeachingLanguage(language, filters).matches).toBe(false);
  expect(
    evaluateTeachingLanguage(language, { ...filters, teachingLanguage: ['English', 'French'] })
      .matches,
  ).toBe(true);
  expect(
    discover(filters, undefined, [
      {
        ...card,
        catalogSummary: {
          ...card.catalogSummary!,
          kind: 'admission',
          studyOptions: undefined,
          language,
        },
      },
    ]).total,
  ).toBe(0);
});

test('language choices preserve negative findings, confidence and Likely gates', () => {
  const filters = catalogSearch.parse({ teachingLanguage: ['French', 'English'] });
  expect(
    studyMatch([{ ...option, language: { ...option.language, blocked: true } }], {
      ...filters,
      likely: true,
    }),
  ).toBeUndefined();
  expect(
    studyMatch([{ ...option, language: { ...option.language, confidence: 'unverified' } }], filters)
      ?.label,
  ).toBe('Match');
  const assumed = {
    ...option,
    language: { ...option.language, requiresLikely: true, confidence: 'assumed' as const },
  };
  expect(studyMatch([assumed], filters)).toBeUndefined();
  expect(studyMatch([assumed], { ...filters, likely: true })?.label).toBe('Likely Match');
  expect(
    studyMatch(
      [{ ...option, language: { ...option.language, blocked: true } }],
      catalogSearch.parse({}),
    )?.label,
  ).toBe('Confirmed Match');
});

test('a newer failed option still supersedes historical terms with multiple choices', () => {
  const old = { ...option, pastYear: 2025 };
  const current = {
    ...option,
    id: 'current',
    confidence: { ...option.confidence, nationality: undefined },
  };
  const filters = catalogSearch.parse({
    subject: ['Technology', 'Science'],
    teachingLanguage: ['French', 'English'],
    likely: true,
  });
  expect(studyMatch([old], filters)?.label).toBe('Likely Match');
  expect(studyMatch([old, current], filters)).toBeUndefined();
});

test('empty arrays do not activate subject or language filters or hide stand-alone Universities', () => {
  const university = { ...card, type: 'university' as const, catalogSummary: undefined };
  expect(discover(catalogSearch.parse({}), undefined, [university]).total).toBe(1);
  expect(discover(catalogSearch.parse({ applyFrom: [] }), undefined, [university]).total).toBe(1);
  for (const applyFrom of [
    ['indonesia', 'japan'],
    ['japan', 'indonesia'],
  ]) {
    expect(discover(catalogSearch.parse({ applyFrom }), undefined, [university]).total).toBe(1);
    expect(
      discover(catalogSearch.parse({ applyFrom, noPriorTies: true }), undefined, [university])
        .total,
    ).toBe(0);
  }
  expect(
    discover(catalogSearch.parse({ applyFrom: 'france' }), undefined, [university]).total,
  ).toBe(0);
  const match = studyMatch([option], catalogSearch.parse({}));
  expect(match?.activeConditions).not.toContain('subject');
  expect(match?.activeConditions).not.toContain('teachingLanguage');
});
