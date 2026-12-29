import { expect, test } from 'bun:test';

function discover(args: string[]) {
  // GitHub Actions makes Bun prefix file names with ::group::, which breaks the checks below.
  const result = Bun.spawnSync([...args, '--test-name-pattern', '^$', '--pass-with-no-tests'], {
    env: { ...process.env, GITHUB_ACTIONS: 'false' },
  });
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
  for (const [command, directory] of [
    ['test:integration', 'integration'],
    ['test:build', 'build'],
  ]) {
    const output = discover(['bun', 'run', command!, '--']);
    const files = output.split('\n').filter((line) => /\.(?:test|spec)\.tsx?:$/.test(line));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(file).toStartWith(`tests/${directory}/`);
    expect(output).not.toContain('.spec.ts:');
  }
}, 15_000);

test('Playwright splits every browser spec between public, features and real Clerk exactly once', async () => {
  const bunList = Bun.spawnSync([
    'bun',
    'node_modules/@playwright/test/cli.js',
    'test',
    '--config',
    'playwright.auth-real.config.ts',
    '--list',
    '--reporter=list',
  ]);
  expect(bunList.exitCode).toBe(0);
  expect(bunList.stdout.toString()).toContain('Total: 3 tests in 1 file');
  const files = new Set<string>();
  for (const project of ['public', 'features', 'auth-real']) {
    const config =
      project === 'public' ? 'playwright.config.ts' : `playwright.${project}.config.ts`;
    const result = Bun.spawnSync([
      'node',
      'node_modules/@playwright/test/cli.js',
      'test',
      '--config',
      config,
      '--list',
      '--reporter=list',
    ]);
    const output = result.stdout.toString() + result.stderr.toString();
    expect(result.exitCode, output).toBe(0);
    expect(output).toContain('[' + project + ']');
    expect(output).toContain('Total:');
    if (project === 'auth-real') expect(output).toContain('Total: 3 tests in 1 file');
    expect(output).not.toMatch(/\.test\.tsx?:\d|integration\/|build\//);
    const specs = new Set([...output.matchAll(/› (.+?\.spec\.ts):\d+/g)].map((match) => match[1]!));
    for (const spec of specs) {
      expect(files.has(spec), spec).toBe(false);
      const suite =
        spec === 'auth-real.spec.ts'
          ? 'auth-real'
          : /(?:-auth|task-focus)\.spec\.ts$/.test(spec)
            ? 'features'
            : 'public';
      expect(suite, spec).toBe(project);
      files.add(spec);
    }
  }
  for await (const spec of new Bun.Glob('**/*.spec.ts').scan('tests'))
    expect(files.has(spec), spec).toBe(true);
}, 15_000);
