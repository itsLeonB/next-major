import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse, stringify } from 'yaml';
import countrySource from '../../assets/countries.json';
import { buildCatalog } from '../../scripts/build-catalog';
import { catalogSearch } from '../../src/features/catalog/source';
import { studyMatch } from '../../src/features/catalog/study-match';
import { matchesTeachingLanguage } from '../../src/features/catalog/study';
import {
  explicitLanguages,
  languageLocations,
  optionLanguages,
} from '../../src/features/catalog/teaching-language';
import type { CountryLanguages } from '../../src/features/catalog/teaching-language';
import type { OptionSummary } from '../../src/features/catalog/yaml-source';

const countries: CountryLanguages = {
  ...Object.fromEntries(Object.entries(countrySource).map(([id, { en }]) => [id, { en }])),
  uk: {
    en: 'United Kingdom',
    teachingLanguages: ['English'],
    teachingLanguageSources: ['https://country.example/uk'],
  },
  canada: {
    en: 'Canada',
    teachingLanguages: ['English', 'French'],
    teachingLanguageSources: ['https://country.example/canada'],
  },
  france: { en: 'France', teachingLanguages: ['French'] },
  // Even a configured aggregate must not get a default.
  international: { en: 'International', teachingLanguages: ['English'] },
};
const sources = [{ url: 'https://course.example/language', checkedAt: '2026-01-01' }];
const pass = { confidence: 'confirmed' as const, result: 'pass' as const, sources };
const filters = catalogSearch.parse({ teachingLanguage: 'English', likely: false });
const base: OptionSummary = {
  id: 'course',
  degreeLevel: 'S2',
  destinationCountry: 'canada',
  confidence: { nationality: 'confirmed', residence: 'confirmed', attendance: 'confirmed' },
  requiredPresence: ['remote'],
};

for (const finding of [
  undefined,
  { confidence: 'unknown' as const, gap: 'Course language is unknown.', sources },
  {
    confidence: 'conflicting' as const,
    gap: 'Sources disagree.',
    sources: [...sources, { ...sources[0]!, url: 'https://course.example/other' }],
  },
]) {
  test(`missing/unknown/conflicting language uses ANY country default without Likely: ${finding?.confidence ?? 'missing'}`, () => {
    const option: OptionSummary = {
      ...base,
      teachingLanguage: finding ? 'German' : undefined,
      findings: finding ? { teachingLanguage: finding } : undefined,
    };
    const summary = {
      ...option,
      teachingLanguageLocation: optionLanguages(option, finding, [], countries),
    };
    expect(summary.teachingLanguageLocation).toMatchObject({
      languages: ['English', 'French'],
      countryDefault: true,
      sourceUrls: countries.canada!.teachingLanguageSources,
    });
    for (const teachingLanguage of ['English', 'French']) {
      expect(studyMatch([summary], { ...filters, teachingLanguage })).toMatchObject({
        id: 'course',
        label: 'Match',
      });
    }
    expect(summary.confidence).not.toHaveProperty('teachingLanguage');
    expect(summary.findings?.teachingLanguage).toEqual(finding);
    expect(studyMatch([summary], { ...filters, teachingLanguage: 'German' })).toBeUndefined();
    expect(
      studyMatch(
        [{ ...summary, confidence: { ...summary.confidence, residence: undefined } }],
        filters,
      ),
    ).toBeUndefined();
    expect(
      studyMatch(
        [{ ...summary, confidence: { ...summary.confidence, residence: 'assumed' } }],
        filters,
      ),
    ).toBeUndefined();
    expect(
      studyMatch([{ ...summary, confidence: { ...summary.confidence, residence: 'assumed' } }], {
        ...filters,
        likely: true,
      })?.label,
    ).toBe('Likely Match');
  });
}

test('own explicit languages override defaults; assumed evidence still needs Likely; a failure blocks fallback', () => {
  for (const confidence of ['confirmed', 'assumed'] as const) {
    const finding =
      confidence === 'confirmed'
        ? pass
        : {
            ...pass,
            confidence,
            assumption: 'English teaching is assumed.',
            gap: 'Check the course.',
          };
    const option = {
      ...base,
      teachingLanguage: 'German',
      confidence: { ...base.confidence, teachingLanguage: confidence },
      findings: { teachingLanguage: finding },
    };
    const summary = {
      ...option,
      teachingLanguageLocation: optionLanguages(
        option,
        finding,
        ['English'],
        confidence === 'assumed' ? {} : countries,
      ),
    };
    expect(summary.teachingLanguageLocation.languages).toEqual(['German']);
    expect(studyMatch([summary], filters)).toBeUndefined();
    expect(studyMatch([summary], { ...filters, teachingLanguage: 'German' })?.label).toBe(
      confidence === 'confirmed' ? 'Confirmed Match' : undefined,
    );
    expect(
      studyMatch([summary], { ...filters, teachingLanguage: 'German', likely: true })?.label,
    ).toBe(confidence === 'confirmed' ? 'Confirmed Match' : 'Likely Match');
  }
  const fail = { ...pass, result: 'fail' as const };
  const summary = {
    ...base,
    teachingLanguage: 'English',
    teachingLanguageLocation: optionLanguages(base, fail, ['English'], countries),
  };
  expect(summary.teachingLanguageLocation.languages).toEqual([]);
  expect(studyMatch([summary], { ...filters, likely: true })).toBeUndefined();
});

test('course inheritance uses explicit course languages, never university languages; no defaults for unconfigured/international or required multi-country study', () => {
  expect(optionLanguages(base, undefined, ['German'], countries)).toEqual({
    country: 'canada',
    languages: ['German'],
    fromDegreeProgram: true,
  });
  expect(optionLanguages(base, undefined, [], countries).languages).toEqual(['English', 'French']);
  for (const country of ['international', 'japan', 'unconfigured'])
    expect(languageLocations([country], [], countries)[0]!.languages).toEqual([]);
  expect(
    languageLocations(['uk', 'france'], [], countries, true).map((item) => item.languages),
  ).toEqual([[], []]);
  expect(
    languageLocations(['uk', 'france'], ['English'], countries, true).map((item) => item.languages),
  ).toEqual([['English'], ['English']]);
  expect(languageLocations(['uk', 'france'], [], countries).map((item) => item.languages)).toEqual([
    ['English'],
    ['French'],
  ]);
  expect(explicitLanguages({ teachingLanguages: ['German'] })).toEqual(['German']);
});

test('unknown language inherits clear linked course data, but a conflict uses country defaults', () => {
  const finding = { confidence: 'unknown' as const, gap: 'No Option language was found.', sources };
  const option = { ...base, findings: { teachingLanguage: finding } };
  const inherited = {
    ...option,
    teachingLanguageLocation: optionLanguages(option, finding, ['German'], countries),
  };
  expect(inherited.teachingLanguageLocation).toEqual({
    country: 'canada',
    languages: ['German'],
    fromDegreeProgram: true,
  });
  expect(studyMatch([inherited], { ...filters, teachingLanguage: 'German' })?.label).toBe('Match');
  expect(studyMatch([inherited], filters)).toBeUndefined();
  expect(inherited.findings.teachingLanguage).toEqual(finding);
  const conflict = {
    confidence: 'conflicting' as const,
    sources: [...sources, { ...sources[0]!, url: 'https://course.example/other' }],
  };
  expect(optionLanguages(base, conflict, ['German'], countries)).toMatchObject({
    languages: ['English', 'French'],
    countryDefault: true,
  });
  expect(
    optionLanguages(base, { ...pass, result: 'fail' }, ['German'], countries).languages,
  ).toEqual([]);
});

test('an assumed country language uses defaults without replacing its original evidence', () => {
  const finding = {
    ...pass,
    confidence: 'assumed' as const,
    assumption: 'English is assumed for Canadian study.',
    gap: 'Course teaching is not verified.',
  };
  const option = {
    ...base,
    teachingLanguage: 'English',
    teachingLanguageAssumption: 'English is assumed for Canadian study.',
    findings: { teachingLanguage: finding },
    confidence: { ...base.confidence, teachingLanguage: 'assumed' as const },
  };
  const summary = {
    ...option,
    teachingLanguageLocation: optionLanguages(option, finding, [], countries),
  };
  expect(summary.teachingLanguageLocation.countryDefault).toBe(true);
  expect(studyMatch([summary], filters)?.label).toBe('Match');
  expect(summary.findings.teachingLanguage).toEqual(finding);
  expect(summary.confidence.teachingLanguage).toBe('assumed');
});

test('listing language filters use the same destination, preserve assumptions and block failures', () => {
  const alternatives = languageLocations(['uk', 'france'], [], countries);
  const match = (country: string, teachingLanguage: string) =>
    alternatives.some((location) =>
      matchesTeachingLanguage(location, { ...filters, country, teachingLanguage }),
    );
  expect(match('uk', 'English')).toBe(true);
  expect(match('france', 'French')).toBe(true);
  expect(match('uk', 'French')).toBe(false);
  expect(match('france', 'English')).toBe(false);
  expect(match('region-europe', 'French')).toBe(true);
  const finding = {
    ...pass,
    confidence: 'assumed' as const,
    assumption: 'English-taught course list applies.',
    gap: 'Check the intake.',
  };
  const location = { country: 'uk', languages: ['English'], finding };
  expect(matchesTeachingLanguage(location, filters)).toBe(false);
  expect(matchesTeachingLanguage(location, { ...filters, likely: true })).toBe(true);
  expect(matchesTeachingLanguage({ ...location, countryDefault: true }, filters)).toBe(true);
  expect(
    matchesTeachingLanguage(
      { ...location, finding: { ...pass, result: 'fail' }, countryDefault: true },
      { ...filters, likely: true },
    ),
  ).toBe(false);
});

test('explicit language arrays match ANY language and preserve scalar/array supersession', () => {
  const option = {
    ...base,
    teachingLanguages: ['English', 'French'],
    confidence: { ...base.confidence, teachingLanguage: 'confirmed' as const },
    findings: { teachingLanguage: pass },
  };
  const summary = {
    ...option,
    teachingLanguageLocation: optionLanguages(option, pass, [], countries),
  };
  for (const teachingLanguage of ['English', 'French'])
    expect(studyMatch([summary], { ...filters, teachingLanguage })?.label).toBe('Confirmed Match');
  const past = {
    ...base,
    pastYear: 2024,
    teachingLanguage: 'English',
    teachingLanguageLocation: optionLanguages(base, undefined, [], countries),
  };
  const current = { ...base, id: 'current', teachingLanguages: ['English'], confidence: {} };
  expect(studyMatch([past], { ...filters, likely: true })?.id).toBe(base.id);
  expect(studyMatch([past, current], { ...filters, likely: true })).toBeUndefined();
});

test('a sourced assumed English course in Japan keeps its own language and Likely gate', () => {
  const finding = {
    ...pass,
    confidence: 'assumed' as const,
    assumption: 'This course appears in the English-taught list.',
    gap: 'Check the current intake.',
  };
  const option = {
    ...base,
    destinationCountry: 'japan',
    teachingLanguage: 'English',
    findings: { teachingLanguage: finding },
    confidence: { ...base.confidence, teachingLanguage: 'assumed' as const },
  };
  const summary = {
    ...option,
    teachingLanguageLocation: optionLanguages(option, finding, [], {
      japan: { en: 'Japan', teachingLanguages: ['Japanese'] },
    }),
  };
  expect(summary.teachingLanguageLocation).toEqual({ country: 'japan', languages: ['English'] });
  expect(studyMatch([summary], filters)).toBeUndefined();
  expect(studyMatch([summary], { ...filters, likely: true })?.label).toBe('Likely Match');
  expect(
    studyMatch([summary], { ...filters, teachingLanguage: 'Japanese', likely: true }),
  ).toBeUndefined();
});

test('current failure supersedes old course terms even when old language has a country default', () => {
  const historical = {
    ...base,
    degreeProgramId: 'course',
    pastYear: 2024,
    teachingLanguage: 'English',
    teachingLanguageLocation: optionLanguages(base, undefined, [], countries),
  };
  const current = { ...base, id: 'current', degreeProgramId: 'course', confidence: {} };
  expect(studyMatch([historical, current], { ...filters, likely: true })).toBeUndefined();
});

test('publication covers every listing type and keeps destination language separate from funder country', async () => {
  const root = await mkdtemp(join(tmpdir(), 'country-languages-'));
  try {
    const source = join(root, 'source'),
      output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    const change = async (file: string, update: (record: ReturnType<typeof parse>) => void) => {
      const path = join(source, file + '.yaml');
      const record = parse(await Bun.file(path).text());
      update(record);
      await Bun.write(path, stringify(record));
    };
    await change('providers/example-college', (record) => {
      record.country = 'canada';
    });
    await change('providers/partner-college', (record) => {
      record.country = 'france';
      record.teachingLanguages = ['German'];
    });
    for (const id of ['data-msc', 'software-msc'])
      await change('programs/' + id, (record) => {
        delete record.teachingLanguages;
      });
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.destinations = ['uk', 'france'];
      record.studyOptions = [
        {
          id: 'local',
          degreeProgramId: 'software-msc',
          degreeLevel: 'S2',
          destinationCountry: 'uk',
        },
        { id: 'joint', degreeProgramId: 'data-msc', degreeLevel: 'S2', destinationCountry: 'uk' },
      ];
      record.degreePrograms.push('software-msc');
    });
    await change('scholarships/sample-joint-award/opportunity', (record) => {
      record.teachingLanguage = 'German';
    });
    await buildCatalog(source, output, { countries });
    const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const summary = (id: string) =>
      entries.find((entry: { id: string }) => entry.id === id).card.catalogSummary;
    expect(summary('example-college').teachingLanguageLocations).toEqual([
      {
        country: 'canada',
        languages: ['English', 'French'],
        countryDefault: true,
        sourceUrls: ['https://country.example/canada'],
      },
    ]);
    expect(summary('partner-college').teachingLanguageLocations).toEqual([
      { country: 'france', languages: ['German'] },
    ]);
    for (const id of ['graduate-entry', 'sample-field-award']) {
      expect(summary(id).teachingLanguageLocations[0]).toMatchObject({
        country: 'uk',
        languages: ['English'],
        countryDefault: true,
      });
      expect(summary(id).studyOptions).toBeUndefined();
    }
    expect(summary('sample-joint-award').teachingLanguageLocations).toEqual([
      { country: 'uk', languages: ['German'] },
    ]);
    expect(
      summary('sample-data-award').teachingLanguageLocations.map(
        (item: { country: string; languages: string[] }) => [item.country, item.languages],
      ),
    ).toEqual([
      ['uk', ['English']],
      ['france', ['French']],
    ]);
    const option = summary('sample-data-award').studyOptions[0];
    expect(option.teachingLanguageLocation).toMatchObject({
      country: 'uk',
      languages: ['English'],
      countryDefault: true,
    });
    expect(option.teachingLanguage).toBeUndefined();
    expect(option.confidence.teachingLanguage).toBeUndefined();
    expect(summary('sample-data-award').studyOptions[1].teachingLanguageLocation.languages).toEqual(
      [],
    );
    const program = async (id: string) =>
      (await Bun.file(join(output, 'v1', version, 'programs', id + '.json')).json()).program;
    expect((await program('software-msc')).teachingLanguageLocations[0]).toMatchObject({
      country: 'uk',
      languages: ['English'],
      countryDefault: true,
    });
    expect(
      (await program('data-msc')).teachingLanguageLocations.map(
        (item: { languages: string[] }) => item.languages,
      ),
    ).toEqual([[], []]);
    await change('providers/example-college', (record) => {
      record.teachingLanguages = ['German'];
    });
    const localLanguage = async () => {
      await buildCatalog(source, output, { countries });
      const next = await Bun.file(join(output, 'v1/discovery.json')).json();
      return next.entries.find((entry: { id: string }) => entry.id === 'sample-data-award').card
        .catalogSummary.studyOptions[0];
    };
    expect((await localLanguage()).teachingLanguageLocation).toMatchObject({
      languages: ['English'],
      countryDefault: true,
    });
    await change('programs/software-msc', (record) => {
      record.teachingLanguages = ['Spanish'];
    });
    expect((await localLanguage()).teachingLanguageLocation).toEqual({
      country: 'uk',
      languages: ['Spanish'],
      fromDegreeProgram: true,
    });
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.sharedFindings = { teachingLanguage: { ...pass, result: 'fail' } };
      record.studyOptions[0].findings = { teachingLanguage: pass };
    });
    expect((await localLanguage()).teachingLanguageLocation.languages).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
