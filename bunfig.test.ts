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

test('D1 and build scripts use two isolated file workers, not concurrent tests', async () => {
  const { scripts } = await Bun.file('package.json').json();
  for (const command of ['test:integration', 'test:build']) {
    const args = scripts[command].split(/\s+/) as string[];
    expect(args.filter((arg) => arg.startsWith('--parallel'))).toEqual(['--parallel=2']);
    expect(args).not.toContain('--no-isolate');
    expect(args.some((arg) => arg.startsWith('--concurrent'))).toBe(false);
  }
});

test('D1 and build commands discover only their own suites', async () => {
  const { scripts } = await Bun.file('package.json').json();
  for (const [command, directory] of [
    ['test:integration', 'integration'],
    ['test:build', 'build'],
  ]) {
    const parallel = discover(['bun', 'run', command!, '--']);
    // Parallel output hides file names; use the same command without workers to check every path.
    const output = discover([
      'sh',
      '-c',
      scripts[command!].replace(' --parallel=2', '') + ' "$@"',
      command!,
    ]);
    const files = output.split('\n').filter((line) => /\.(?:test|spec)\.tsx?:$/.test(line));
    const expected = [...new Bun.Glob('**/*.test.{ts,tsx}').scanSync(`tests/${directory}`)].map(
      (file) => `tests/${directory}/${file}:`,
    );
    expect(expected.length).toBeGreaterThan(0);
    expect(parallel).toContain('2x PARALLEL');
    expect(parallel).toContain(`Searched ${expected.length} files`);
    expect(files.sort()).toEqual(expected.sort());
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
