import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse, stringify } from 'yaml';
import { buildCatalog } from '../../scripts/build-catalog';
import countrySource from '../../assets/countries.json';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StudyTerms } from '../../src/features/catalog/catalog-display';

for (const confidence of ['unknown', 'conflicting'] as const) {
  test(`publication retains ${confidence} claims without treating them as clear course languages`, async () => {
    const root = await mkdtemp(join(tmpdir(), 'language-conflict-'));
    try {
      const source = join(root, 'source');
      const output = join(root, 'output');
      await cp('tests/fixtures/degree-programs', source, { recursive: true });
      const programPath = join(source, 'programs/software-msc.yaml');
      const program = parse(await Bun.file(programPath).text());
      program.studyLocations = ['canada'];
      await Bun.write(programPath, stringify(program));
      const path = join(source, 'scholarships/sample-data-award/opportunity.yaml');
      const opportunity = parse(await Bun.file(path).text());
      const finding = {
        confidence,
        gap: 'The saved German claim is unresolved.',
        sources: [
          { url: 'https://college.example/language-a', checkedAt: '2026-01-01' },
          { url: 'https://college.example/language-b', checkedAt: '2026-01-01' },
        ],
      };
      opportunity.destinations = ['canada'];
      opportunity.degreePrograms = ['software-msc'];
      opportunity.studyOptions = [
        {
          id: 'unresolved-language',
          degreeProgramId: 'software-msc',
          degreeLevel: 'S2',
          destinationCountry: 'canada',
          teachingLanguage: 'German',
          findings: { teachingLanguage: finding },
        },
      ];
      await Bun.write(path, stringify(opportunity));
      await buildCatalog(source, output, {
        countries: {
          ...countrySource,
          canada: {
            en: 'Canada',
            teachingLanguages: ['English', 'French'],
            teachingLanguageSources: ['https://country.example/canada'],
          },
        },
      });
      const { entries } = await Bun.file(join(output, 'v2/discovery.json')).json();
      const option = entries.find((entry: { id: string }) => entry.id === 'sample-data-award').card
        .catalogSummary.studyOptions[0];
      expect(option.teachingLanguage).toBe('German');
      expect(option.findings.teachingLanguage).toEqual(finding);
      expect(
        option.language.evidence.find((fact: { scope: string }) => fact.scope === 'own').finding,
      ).toEqual(finding);
      expect(option.language.locations[0].languages).toEqual(
        confidence === 'unknown' ? ['English'] : ['English', 'French'],
      );
      expect(option.language.locations[0].provenance).toBe(
        confidence === 'conflicting' ? 'country' : 'program',
      );
      expect(option.confidence.teachingLanguage).toBeUndefined();
      const html = renderToStaticMarkup(createElement(StudyTerms, { option }));
      expect(html).toContain('Original language finding: ');
      expect(html).toContain(confidence);
      expect(html).toContain(finding.gap);
      for (const source of finding.sources) expect(html).toContain(source.url);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
}
