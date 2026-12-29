import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildCatalog } from '../../scripts/build-catalog';

test('publish explicit Study Options and reject unsupported course links before replacing the index', async () => {
  const root = await mkdtemp(join(tmpdir(), 'study-options-'));
  try {
    const source = join(root, 'source'),
      output = join(root, 'output');
    await cp('tests/fixtures/study-options', source, { recursive: true });
    await buildCatalog(source, output);
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const published = await index.text();
    const { entries } = JSON.parse(published);
    const award = entries.find(({ id }: { id: string }) => id === 'world-study-award');
    expect(award.card.catalogSummary.studyOptions).toMatchObject([
      {
        degreeProgramName: 'MSc Computing',
        destinationCountry: 'kenya',
        teachingLanguage: 'English',
      },
      {
        degreeProgramName: 'MSc Computing',
        destinationCountry: 'france',
        teachingLanguage: 'French',
      },
      { subject: 'Technology', teachingLanguage: 'English' },
    ]);
    const file = join(source, 'scholarships/world-study-award/opportunity.yaml');
    const yaml = await Bun.file(file).text();
    for (const invalid of [
      yaml.replace('degreePrograms: [computing-msc]', ''),
      yaml.replace('subject: Computer Science', 'subject: FinTech'),
      yaml.replace('id: paris', 'id: nairobi'),
      yaml.replace('teachingLanguage: French', 'teachingLanguage: Spanish'),
      yaml.replace(
        'sourceUrl: https://study.example/award',
        'sourceUrl: https://study.example/unlisted',
      ),
      yaml.replace('destinationCountry: kenya', 'destinationCountry: canada'),
    ]) {
      await writeFile(file, invalid);
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect(await index.text()).toBe(published);
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
