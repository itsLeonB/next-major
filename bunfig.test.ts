import { expect, test } from 'bun:test';

function discover(args: string[]) {
  const result = Bun.spawnSync([...args, '--test-name-pattern', '^$', '--pass-with-no-tests']);
  const output = result.stdout.toString() + result.stderr.toString();
  expect(result.exitCode, output).toBe(0);
  return output;
}

test('default Bun discovery finds colocated units, not browser, D1 or build tests', () => {
  const output = discover(['bun', 'test']);
  expect(output).toContain('src/features/calendar/calendar-model.test.ts:');
  expect(output).toContain('tests/fixtures/server-fn-request.test.ts:');
  expect(output).not.toMatch(/\n(?:unit\/|tests\/(?:integration|build)\/|.*\.spec\.ts:)/);
});

test('D1 and build commands discover only their own suites', () => {
  for (const [command, directory] of [['test:integration', 'integration'], ['test:build', 'build']]) {
    const output = discover(['bun', 'run', command!, '--']);
    const files = output.split('\n').filter(line => /\.(?:test|spec)\.tsx?:$/.test(line));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(file).toStartWith(`tests/${directory}/`);
    expect(output).not.toContain('.spec.ts:');
  }
});

test('Playwright discovers browser specs, not Bun tests', () => {
  const result = Bun.spawnSync(['node', 'node_modules/@playwright/test/cli.js', 'test', '--list']);
  const output = result.stdout.toString() + result.stderr.toString();
  expect(result.exitCode, output).toBe(0);
  expect(output).toContain('[public]');
  expect(output).not.toContain('[features-mocked]');
  expect(output).toContain('Total:');
  expect(output).not.toMatch(/\.test\.tsx?:\d/);
  expect(output).not.toContain('integration/');
  expect(output).not.toContain('build/');
}, 15_000);
