import { expect, test } from 'bun:test';
import { parseArgs } from './arguments';

test('the isolated browser runner can refresh English screenshots without arbitrary CLI options', () => {
  expect(parseArgs(['--update-snapshots', 'tests/calendar.spec.ts'])).toEqual({
    port: 4398, publicationCheck: false, playwright: ['--update-snapshots', 'tests/calendar.spec.ts'],
  });
  for (const option of ['--config', '--ui', '--update-snapshots=all']) expect(() => parseArgs([option])).toThrow('Unsupported test argument');
});
