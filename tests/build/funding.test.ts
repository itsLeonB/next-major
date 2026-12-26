import { expect, test } from 'bun:test';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCatalog } from '../../scripts/build-catalog';

test('publishes one award budget with dated evidence and the course-specific shortfall', async () => {
  const root = await mkdtemp(join(tmpdir(), 'funding-'));
  try {
    const source = join(root, 'source');
    const output = join(root, 'output');
    await cp('tests/fixtures/degree-programs', source, { recursive: true });
    await cp('tests/fixtures/funding', source, { recursive: true });
    await buildCatalog(source, output);
    const index = Bun.file(join(output, 'v1/discovery.json'));
    const { version } = await index.json();
    const detail = async (id: string) => (await Bun.file(join(output, 'v1', version, id + '.json')).json()).card.catalog;
    const award = await detail('budget-award');
    expect(award.sharedFindings.fullFunding).toMatchObject({
      result: 'pass', confidence: 'confirmed',
      sources: [{ url: 'https://college.example/budget-award' }, { url: 'https://budget.example/london', checkedAt: '2025-05-02' }],
      assessment: { place: 'London', period: 'September 2025 to August 2026', currency: 'GBP', stipend: 16000, tuition: 0, taxes: 500, mandatoryFees: 500, housing: 9000, livingExcludingHousing: 6000 },
    });
    expect(award.studyOptions[1]).toMatchObject({ degreeProgramId: 'software-msc', findings: { fullFunding: { result: 'fail', assessment: { tuition: 9000 } } } });
    expect((await detail('waiver-award')).sharedFindings.fullFunding).toMatchObject({ result: 'fail', assessment: { tuitionWaiver: 9000, stipend: 0 } });
    expect((await detail('estimated-award')).sharedFindings.fullFunding).toMatchObject({ confidence: 'assumed', assumption: 'Shared housing is available.', gap: 'Room allocation is pending.' });
    expect((await detail('uncosted-award')).sharedFindings.fullFunding.confidence).toBe('unknown');

    const file = Bun.file(join(source, 'scholarships/budget-award/opportunity.yaml'));
    const yaml = await file.text();
    for (const [from, to] of [
      ['stipend: 16000', 'stipend: 15999'], ['taxes: 500', 'taxes: 501'], ['mandatoryFees: 500', 'mandatoryFees: 501'],
      ['stipend: 16000', 'stipend: 0'], ['housing: 9000', 'housing: -1'], ['currency: GBP', 'currency: ZZZ'],
      ['tuition: 0', 'tuition: 1'], ['period: September 2025 to August 2026', ''], ['limits: Travel', 'rent: 9000\n      limits: Travel'],
    ] as const) {
      await Bun.write(file, yaml.replace(from, to));
      await expect(buildCatalog(source, output)).rejects.toThrow();
      expect((await index.json()).version).toBe(version);
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});
