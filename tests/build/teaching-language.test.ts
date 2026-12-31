import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse, stringify } from 'yaml';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import countrySource from '../../assets/countries.json';
import { buildCatalog, readCatalog } from '../../scripts/build-catalog';
import { catalogSearch, type PublicOpportunity } from '../../src/features/catalog/source';
import { discover } from '../../src/features/catalog/discovery';
import { studyMatch } from '../../src/features/catalog/study-match';
import { TeachingLanguages, StudyTerms } from '../../src/features/catalog/catalog-display';
import type { CountryLanguages } from '../../src/features/catalog/teaching-language';
import type { OptionSummary, PublishedProgram } from '../../src/features/catalog/yaml-source';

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
  international: { en: 'International', teachingLanguages: ['English'] },
};
const sources = [
  {
    url: 'https://course.example/language',
    checkedAt: '2026-01-01',
    excerpt: 'Course language evidence.',
  },
];
type LanguageFinding = NonNullable<OptionSummary['findings']>['teachingLanguage'];
const pass = { confidence: 'confirmed', result: 'pass', sources } satisfies LanguageFinding;
const assumed = {
  ...pass,
  confidence: 'assumed',
  assumption: 'This intake follows the course list.',
  gap: 'Check the current intake.',
} satisfies LanguageFinding;
const unknown = {
  confidence: 'unknown',
  gap: 'The saved German claim is unresolved.',
  sources,
} satisfies LanguageFinding;
const conflict = {
  confidence: 'conflicting',
  gap: 'The sources disagree.',
  sources: [...sources, { ...sources[0]!, url: 'https://course.example/other' }],
} satisfies LanguageFinding;
const fail = { ...pass, result: 'fail' } satisfies LanguageFinding;
const filters = catalogSearch.parse({ teachingLanguage: 'English', likely: false });

async function fixture(
  run: (context: {
    change: (file: string, update: (record: ReturnType<typeof parse>) => void) => Promise<void>;
    publish: () => Promise<{
      cards: PublicOpportunity[];
      option: OptionSummary;
      program: (id: string) => Promise<PublishedProgram>;
      version: string;
    }>;
    source: string;
    output: string;
  }) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), 'language-policy-'));
  const source = join(root, 'source'),
    output = join(root, 'output');
  try {
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    const change = async (file: string, update: (record: ReturnType<typeof parse>) => void) => {
      const path = join(source, file + '.yaml');
      const record = parse(await Bun.file(path).text());
      update(record);
      await Bun.write(path, stringify(record));
    };
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.destinations = ['canada'];
      record.degreePrograms = ['software-msc', 'data-msc'];
      record.sharedFindings = {
        nationality: { ...pass, countries: ['indonesia'] },
        residence: { ...pass, rule: 'No residence restriction.' },
        attendance: { ...pass, steps: [{ name: 'Apply online', presence: 'remote' }] },
      };
      record.studyOptions = [{ id: 'course', degreeLevel: 'S2', destinationCountry: 'canada' }];
    });
    const publish = async () => {
      await buildCatalog(source, output, { countries });
      const index = await Bun.file(join(output, 'v2/discovery.json')).json();
      expect(index.schemaVersion).toBe(2);
      const cards: PublicOpportunity[] = index.entries.map(
        (entry: { card: PublicOpportunity }) => entry.card,
      );
      const option = cards.find((card) => card.id === 'sample-data-award')!.catalogSummary!
        .studyOptions![0]!;
      const program = async (id: string): Promise<PublishedProgram> =>
        (await Bun.file(join(output, 'v2', index.version, 'programs', id + '.json')).json())
          .program;
      return { cards, option, program, version: index.version };
    };
    await run({ change, publish, source, output });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

for (const finding of [undefined, unknown, conflict]) {
  test(`published ${finding?.confidence ?? 'missing'} language matches ANY country default without Likely`, () =>
    fixture(async ({ change, publish }) => {
      await change('scholarships/sample-data-award/opportunity', (record) => {
        record.studyOptions[0].teachingLanguage = finding ? 'German' : undefined;
        record.studyOptions[0].findings = finding ? { teachingLanguage: finding } : undefined;
      });
      const { cards, option } = await publish();
      expect(option.language.locations[0]).toMatchObject({
        languages: ['English', 'French'],
        provenance: 'country',
        sourceUrls: countries.canada!.teachingLanguageSources,
      });
      for (const teachingLanguage of ['English', 'French']) {
        const result = discover(
          { ...filters, teachingLanguage: [teachingLanguage] },
          undefined,
          cards,
        );
        expect(result.matches.get('sample-data-award')?.label).toBe('Match');
      }
      expect(
        discover({ ...filters, teachingLanguage: ['German'] }, undefined, cards).matches.has(
          'sample-data-award',
        ),
      ).toBe(false);
      expect(option.findings?.teachingLanguage).toEqual(finding);
      expect(option.confidence.teachingLanguage).toBeUndefined();
      expect(
        studyMatch(
          [{ ...option, confidence: { ...option.confidence, residence: undefined } }],
          filters,
        ),
      ).toBeUndefined();
      const residence = {
        ...option,
        confidence: { ...option.confidence, residence: 'assumed' as const },
      };
      expect(studyMatch([residence], filters)).toBeUndefined();
      expect(studyMatch([residence], { ...filters, likely: true })?.label).toBe('Likely Match');
      if (finding) {
        const html = renderToStaticMarkup(createElement(StudyTerms, { option }));
        expect(html).toContain('German');
        expect(html).toContain(finding.gap);
        expect(html).toContain(sources[0]!.excerpt);
        for (const source of finding.sources) expect(html).toContain(source.url);
        expect(html.match(/Original language finding:/g)).toHaveLength(1);
      }
    }));
}

for (const finding of [undefined, pass, assumed]) {
  test(`recorded own language ${finding?.confidence ?? 'without finding'} keeps its gate and label`, () =>
    fixture(async ({ change, publish }) => {
      await change('scholarships/sample-data-award/opportunity', (record) => {
        record.studyOptions[0].teachingLanguages = ['English', 'German'];
        record.studyOptions[0].findings = finding ? { teachingLanguage: finding } : undefined;
      });
      const { option } = await publish();
      expect(option.language.locations[0]?.provenance).toBe('own');
      const expected =
        finding?.confidence === 'assumed' ? undefined : finding ? 'Confirmed Match' : 'Match';
      for (const teachingLanguage of ['English', 'German']) {
        expect(
          studyMatch([option], { ...filters, teachingLanguage: [teachingLanguage] })?.label,
        ).toBe(expected);
        expect(
          studyMatch([option], { ...filters, teachingLanguage: [teachingLanguage], likely: true })
            ?.label,
        ).toBe(finding?.confidence === 'assumed' ? 'Likely Match' : expected);
      }
      expect(studyMatch([option], { ...filters, teachingLanguage: [] })?.label).toBe(
        'Confirmed Match',
      );
    }));
}

for (const shared of [true, false]) {
  test(`${shared ? 'shared' : 'own'} failure blocks even when the other language finding passes`, () =>
    fixture(async ({ change, publish }) => {
      await change('scholarships/sample-data-award/opportunity', (record) => {
        record.sharedFindings.teachingLanguage = shared ? fail : pass;
        Object.assign(record.studyOptions[0], {
          teachingLanguage: 'English',
          findings: { teachingLanguage: shared ? pass : fail },
        });
      });
      const { option } = await publish();
      expect(option.language.blocked).toBe(true);
      expect(option.language.evidence.filter((fact) => fact.finding)).toHaveLength(2);
      expect(studyMatch([option], { ...filters, likely: true })).toBeUndefined();
      expect(studyMatch([option], { ...filters, teachingLanguage: [] })?.label).toBe(
        'Confirmed Match',
      );
    }));
}

test('country assumption uses defaults; a sourced own assumption keeps its own language', () =>
  fixture(async ({ change, publish }) => {
    await change('scholarships/sample-data-award/opportunity', (record) => {
      Object.assign(record.studyOptions[0], {
        teachingLanguage: 'English',
        teachingLanguageAssumption: 'Assumed from the country.',
        findings: { teachingLanguage: assumed },
      });
    });
    let { option } = await publish();
    expect(option.language.locations[0]?.provenance).toBe('country');
    expect(studyMatch([option], filters)?.label).toBe('Match');
    await change('scholarships/sample-data-award/opportunity', (record) => {
      delete record.studyOptions[0].teachingLanguageAssumption;
    });
    ({ option } = await publish());
    expect(option.language.locations[0]?.provenance).toBe('own');
    expect(studyMatch([option], filters)).toBeUndefined();
    expect(studyMatch([option], { ...filters, likely: true })?.label).toBe('Likely Match');
  }));

test('unknown inherits explicit linked language; conflict uses defaults; required countries never fall back', () =>
  fixture(async ({ change, publish, source, output }) => {
    await change('programs/software-msc', (record) => {
      record.studyLocations = ['canada'];
    });
    await change('scholarships/sample-data-award/opportunity', (record) => {
      Object.assign(record.studyOptions[0], {
        degreeProgramId: 'software-msc',
        teachingLanguage: 'German',
        findings: { teachingLanguage: unknown },
      });
    });
    let { option } = await publish();
    expect(option.language.locations[0]).toMatchObject({
      languages: ['English'],
      provenance: 'program',
    });
    expect(studyMatch([option], filters)?.label).toBe('Match');
    const html = renderToStaticMarkup(createElement(StudyTerms, { option }));
    expect(html).toContain('https://college.example/software-msc');
    expect(html).toContain(sources[0]!.url);
    expect(html).toContain('German');
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.studyOptions[0].findings.teachingLanguage = conflict;
    });
    ({ option } = await publish());
    expect(option.language.locations[0]).toMatchObject({
      languages: ['English', 'French'],
      provenance: 'country',
    });
    const before = await Bun.file(join(output, 'v2/discovery.json')).text();
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.studyOptions[0].findings.teachingLanguage = pass;
    });
    await expect(readCatalog(source, { countries })).rejects.toThrow('Incompatible Degree Program');
    await expect(buildCatalog(source, output, { countries })).rejects.toThrow(
      'Incompatible Degree Program',
    );
    expect(await Bun.file(join(output, 'v2/discovery.json')).text()).toBe(before);
    await change('programs/software-msc', (record) => {
      delete record.teachingLanguages;
      record.studyLocations = ['canada', 'uk'];
    });
    await change('scholarships/sample-data-award/opportunity', (record) => {
      delete record.studyOptions[0].teachingLanguage;
      delete record.studyOptions[0].findings;
    });
    const publication = await publish();
    expect(publication.option.language.locations[0]?.languages).toEqual([]);
    const requiredProgram = await publication.program('software-msc');
    expect(requiredProgram.language.locations.map((location) => location.languages)).toEqual([
      [],
      [],
    ]);
    for (const subject of [{ program: requiredProgram }, { option: publication.option }]) {
      const html = renderToStaticMarkup(createElement(TeachingLanguages, subject));
      expect(html).not.toContain('Country default');
    }
  }));

test('all listing types pair country with language; course and destination defaults do not use provider languages', () =>
  fixture(async ({ change, publish }) => {
    await change('providers/example-college', (record) => {
      record.country = 'canada';
      record.teachingLanguages = ['German'];
    });
    await change('providers/partner-college', (record) => {
      record.country = 'france';
    });
    await change('admissions/graduate-entry/opportunity', (record) => {
      record.destinations = ['uk', 'france'];
    });
    await change('scholarships/sample-field-award/opportunity', (record) => {
      record.destinations = ['international'];
    });
    await change('programs/software-msc', (record) => {
      delete record.teachingLanguages;
    });
    const { cards, program } = await publish();
    const match = (id: string, country: string, teachingLanguage: string) =>
      discover(
        { ...filters, country, teachingLanguage: [teachingLanguage] },
        undefined,
        cards,
      ).items.some((card) => card.id === id);
    expect(match('example-college', 'canada', 'German')).toBe(true);
    expect(match('example-college', 'canada', 'English')).toBe(false);
    expect(match('partner-college', 'france', 'French')).toBe(true);
    expect(match('graduate-entry', 'uk', 'English')).toBe(true);
    expect(match('graduate-entry', 'france', 'French')).toBe(true);
    expect(match('graduate-entry', 'uk', 'French')).toBe(false);
    expect(match('graduate-entry', 'france', 'English')).toBe(false);
    expect(match('sample-field-award', '', 'English')).toBe(false);
    expect(
      renderToStaticMarkup(
        createElement(TeachingLanguages, {
          listing: cards.find((card) => card.id === 'sample-field-award')!,
        }),
      ),
    ).not.toContain('Country default');
    expect((await program('software-msc')).language.locations[0]?.languages).toEqual(['English']);
    const listing = cards.find((card) => card.id === 'graduate-entry')!;
    const html = renderToStaticMarkup(createElement(TeachingLanguages, { listing }));
    expect(html).toContain('Country default');
    expect(html).toContain('https://country.example/uk');
    const courseHtml = renderToStaticMarkup(
      createElement(TeachingLanguages, { program: await program('software-msc') }),
    );
    expect(courseHtml).toContain('https://country.example/uk');
  }));

test('a named current failure replaces historical terms even when its language descriptor is missing', () =>
  fixture(async ({ change, publish }) => {
    await change('programs/software-msc', (record) => {
      record.studyLocations = ['canada'];
    });
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.studyOptions = [
        {
          ...record.studyOptions[0],
          degreeProgramId: 'software-msc',
          teachingLanguage: 'English',
          pastTerms: { year: 2024, assumption: assumed.assumption, gap: assumed.gap, sources },
        },
        {
          ...record.studyOptions[0],
          id: 'current',
          degreeProgramId: 'software-msc',
          findings: { nationality: { ...pass, result: 'fail', countries: ['indonesia'] } },
        },
      ];
    });
    const { cards, option } = await publish();
    const options = cards.find((card) => card.id === 'sample-data-award')!.catalogSummary!
      .studyOptions!;
    expect(studyMatch([option], { ...filters, likely: true })?.id).toBe('course');
    expect(studyMatch(options, { ...filters, likely: true })).toBeUndefined();
  }));

test('shared failure still blocks an unresolved own claim without rejecting valid linked-course input', () =>
  fixture(async ({ change, publish }) => {
    await change('programs/software-msc', (record) => {
      record.studyLocations = ['canada'];
    });
    await change('scholarships/sample-data-award/opportunity', (record) => {
      record.sharedFindings.teachingLanguage = fail;
      Object.assign(record.studyOptions[0], {
        degreeProgramId: 'software-msc',
        teachingLanguage: 'German',
        findings: { teachingLanguage: unknown },
      });
    });
    const { option } = await publish();
    expect(option.language.blocked).toBe(true);
    expect(studyMatch([option], { ...filters, likely: true })).toBeUndefined();
  }));

for (const rawArray of [true, false]) {
  test(`raw ${rawArray ? 'array' : 'scalar'} history supersedes on original claims, never effective defaults`, () =>
    fixture(async ({ change, publish }) => {
      await change('scholarships/sample-data-award/opportunity', (record) => {
        record.studyOptions = [
          {
            ...record.studyOptions[0],
            teachingLanguage: 'German',
            findings: { teachingLanguage: unknown },
            pastTerms: { year: 2024, ...assumed },
          },
          {
            ...record.studyOptions[0],
            id: 'current',
            ...(rawArray ? { teachingLanguages: ['German'] } : { teachingLanguage: 'German' }),
            findings: { nationality: { ...pass, result: 'fail', countries: ['indonesia'] } },
          },
        ];
        delete record.studyOptions[0].pastTerms.result;
        delete record.studyOptions[0].pastTerms.confidence;
      });
      const { cards, option } = await publish();
      const options = cards.find((card) => card.id === 'sample-data-award')!.catalogSummary!
        .studyOptions!;
      expect(option.language.historicalLanguages).toEqual(['German']);
      expect(option.language.locations[0]?.languages).toEqual(['English', 'French']);
      expect(studyMatch([option], { ...filters, likely: true })?.id).toBe('course');
      expect(studyMatch(options, { ...filters, likely: true })).toBeUndefined();
    }));

  test(`a current country assumption preserves raw ${rawArray ? 'array' : 'scalar'} history and replaces old terms`, () =>
    fixture(async ({ change, publish }) => {
      await change('scholarships/sample-data-award/opportunity', (record) => {
        record.studyOptions = [
          {
            ...record.studyOptions[0],
            teachingLanguage: 'English',
            findings: { teachingLanguage: pass },
            pastTerms: { year: 2024, assumption: assumed.assumption, gap: assumed.gap, sources },
          },
          {
            ...record.studyOptions[0],
            id: 'current',
            ...(rawArray ? { teachingLanguages: ['English'] } : { teachingLanguage: 'English' }),
            teachingLanguageAssumption: 'Assumed from country, not verified for this course.',
            findings: { nationality: { ...pass, result: 'fail', countries: ['indonesia'] } },
          },
        ];
      });
      const { cards } = await publish();
      const options = cards.find((card) => card.id === 'sample-data-award')!.catalogSummary!
        .studyOptions!;
      expect(options[1]!.language.historicalLanguages).toEqual(['English']);
      expect(options[1]!.language.locations[0]?.provenance).toBe('country');
      expect(studyMatch([options[0]!], { ...filters, likely: true })?.id).toBe('course');
      expect(studyMatch(options, { ...filters, likely: true })).toBeUndefined();
    }));
}
