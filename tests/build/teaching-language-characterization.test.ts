import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import { buildCatalog } from '../../scripts/build-catalog';
import { catalogSearch } from '../../src/features/catalog/source';
import { studyMatch } from '../../src/features/catalog/study-match';
import type { OptionSummary } from '../../src/features/catalog/yaml-source';

test('inherited language preserves its existing Likely gate independently of its label', async () => {
  const root = await mkdtemp(join(tmpdir(), 'language-characterization-'));
  try {
    const source = join(root, 'source');
    const output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    const path = join(source, 'scholarships/sample-data-award/opportunity.yaml');
    const opportunity = parse(await Bun.file(path).text());
    const sources = [{ url: 'https://college.example/language', checkedAt: '2026-01-01' }];
    const pass = { result: 'pass', confidence: 'confirmed', sources };
    opportunity.degreePrograms = ['software-msc'];
    opportunity.sharedFindings = {
      nationality: { ...pass, countries: ['indonesia'] },
      residence: { ...pass, rule: 'No residence restriction.' },
      attendance: { ...pass, steps: [{ name: 'Apply online', presence: 'remote' }] },
    };
    opportunity.studyOptions = [
      {
        id: 'inherited-language',
        degreeLevel: 'S2',
        destinationCountry: 'uk',
        degreeProgramId: 'software-msc',
        findings: {
          teachingLanguage: {
            result: 'pass',
            confidence: 'assumed',
            assumption: 'The current intake appears to follow the linked course language.',
            gap: 'Check the current intake.',
            sources,
          },
        },
      },
    ];
    await Bun.write(path, stringify(opportunity));
    await buildCatalog(source, output);
    const { entries } = await Bun.file(join(output, 'v2/discovery.json')).json();
    const option: OptionSummary = entries.find(
      (entry: { id: string }) => entry.id === 'sample-data-award',
    ).card.catalogSummary.studyOptions[0];
    expect(option.language.locations[0]?.languages).toEqual(['English']);
    const filters = catalogSearch.parse({ teachingLanguage: 'English', likely: false });
    expect(studyMatch([option], filters)).toBeUndefined();
    expect(studyMatch([option], { ...filters, likely: true })?.label).toBe('Confirmed Match');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
