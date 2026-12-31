import { expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import countries from '../../assets/countries.json';
import { buildCatalog } from '../../scripts/build-catalog';
import { catalogSearch } from '../../src/features/catalog/source';
import { studyMatch } from '../../src/features/catalog/study-match';
import type { OptionSummary } from '../../src/features/catalog/yaml-source';

test('Chevening/Greenwich plain English uses country provenance without a language-only Likely gate', async () => {
  const output = await mkdtemp(join(tmpdir(), 'greenwich-language-'));
  try {
    await buildCatalog('assets/catalog', output, {
      countries: {
        ...countries,
        uk: {
          ...countries.uk,
          teachingLanguages: ['English'],
          teachingLanguageSources: ['https://country.example/uk'],
        },
      },
    });
    const { entries, version } = await Bun.file(join(output, 'v1/discovery.json')).json();
    const detail = await Bun.file(join(output, 'v1', version, 'chevening.json')).json();
    const original = detail.card.catalog.studyOptions.find(
      (option: { degreeProgramId?: string }) =>
        option.degreeProgramId === 'university-of-greenwich-msc-computer-science',
    );
    const summary: OptionSummary = entries
      .find((entry: { id: string }) => entry.id === 'chevening')
      .card.catalogSummary.studyOptions.find((option: { id: string }) => option.id === original.id);
    expect(original.teachingLanguage).toBe('English');
    expect(original.findings.teachingLanguage).toMatchObject({
      confidence: 'assumed',
      result: 'pass',
      assumption: expect.stringContaining('assume English teaching'),
      gap: expect.stringContaining('not verified'),
    });
    expect(summary.findings?.teachingLanguage).toEqual(original.findings.teachingLanguage);
    expect(summary.confidence.teachingLanguage).toBe('assumed');
    expect(summary.teachingLanguageLocation).toMatchObject({
      country: 'uk',
      languages: ['English'],
      countryDefault: true,
    });
    // Isolate language from Chevening's separate unknown residence/attendance conditions.
    const eligible: OptionSummary = {
      ...summary,
      requiredPresence: ['remote'],
      confidence: {
        ...summary.confidence,
        nationality: 'confirmed',
        residence: 'confirmed',
        attendance: 'confirmed',
      },
    };
    const search = catalogSearch.parse({ teachingLanguage: 'English', likely: false });
    expect(studyMatch([eligible], search)).toMatchObject({ id: summary.id, label: 'Match' });
    expect(
      studyMatch([eligible], { ...search, degreeProgramId: summary.degreeProgramId! }),
    ).toBeUndefined();
    expect(
      studyMatch([eligible], { ...search, degreeProgramId: summary.degreeProgramId!, likely: true })
        ?.label,
    ).toBe('Likely Match');
    const { program } = await Bun.file(
      join(output, 'v1', version, 'programs/university-of-greenwich-msc-computer-science.json'),
    ).json();
    expect(program.teachingLanguages).toEqual(['English']);
    expect(program.teachingLanguageAssumption).toContain('assumed for UK study');
    expect(program.teachingLanguageLocations[0]).toMatchObject({
      country: 'uk',
      languages: ['English'],
      countryDefault: true,
    });
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});
