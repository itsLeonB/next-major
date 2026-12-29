import { expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parse } from 'yaml';

const root = import.meta.dir;

test('CI adds lint and format checks without dropping existing checks or enabling Catalog install scripts', () => {
  const workflow = parse(readFileSync('.github/workflows/test.yml', 'utf8'));
  expect([
    ...new Set(workflow.jobs.test.strategy.matrix.include.map((job: { name: string }) => job.name)),
  ]).toEqual([
    'lint',
    'format:check',
    'typecheck',
    'test:unit',
    'test:integration',
    'test:build',
    'test:public',
    'test:features',
  ]);
  expect(String(workflow.env.HUSKY)).toBe('0');
  const catalog = parse(readFileSync('.github/workflows/catalog-review.yml', 'utf8'));
  expect(
    catalog.jobs['validate-catalog-revisions'].steps.some(
      (step: { run?: string }) => step.run === 'bun install --frozen-lockfile --ignore-scripts',
    ),
  ).toBe(true);
});

test('pre-commit fixes staged content, preserves unstaged edits, and restores failed tasks', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'nextmajor-quality-'));
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
    HUSKY: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
  const run = (...args: string[]) => {
    const result = Bun.spawnSync(args, { cwd, env });
    return { code: result.exitCode, output: result.stdout.toString() + result.stderr.toString() };
  };
  const ok = (...args: string[]) => {
    const result = run(...args);
    expect(result.code, result.output).toBe(0);
    return result.output;
  };
  const write = (path: string, text: string) => writeFileSync(join(cwd, path), text);
  try {
    symlinkSync(resolve(root, 'node_modules'), join(cwd, 'node_modules'), 'dir');
    mkdirSync(join(cwd, '.husky'));
    for (const path of ['package.json', '.oxlintrc.json', '.oxfmtrc.json', '.husky/pre-commit']) {
      write(path, readFileSync(join(root, path), 'utf8'));
    }
    // The fixture has no app to typecheck, so a stub stands in: it fails while the marker exists.
    const manifest = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
    manifest.scripts.typecheck = 'test ! -e type-error';
    write('package.json', JSON.stringify(manifest, null, 2) + '\n');
    write('.gitignore', 'node_modules/\n.husky/_/\n');
    ok('git', 'init');
    ok('git', 'config', 'user.name', 'Hook test');
    ok('git', 'config', 'user.email', 'hook-test@example.invalid');
    ok('git', 'config', 'commit.gpgsign', 'false');
    ok('git', 'add', '.');
    ok('git', 'commit', '-m', 'fixture');
    ok('bun', 'run', 'prepare');
    const gap = '\n// Keep the staged and unstaged hunks separate.\n'.repeat(8);
    const tail = "export const unstaged = 'original';\n";
    write('sample.ts', 'export const staged = [0];\n' + gap + tail);
    ok('git', 'add', 'sample.ts');
    ok('git', 'commit', '-m', 'base');
    write('sample.ts', 'export const staged=[...[1,2]];\n' + gap + tail);
    ok('git', 'add', 'sample.ts');
    write(
      'sample.ts',
      'export const staged=[...[1,2]];\n' + gap + tail.replace('original', 'private edit'),
    );
    ok('git', 'commit', '-m', 'staged fixes');
    const committed = ok('git', 'show', 'HEAD:sample.ts');
    expect(committed).toContain('export const staged = [1, 2];');
    expect(committed).toContain(tail);
    expect(committed).not.toContain('private edit');
    expect(readFileSync(join(cwd, 'sample.ts'), 'utf8')).toContain("unstaged = 'private edit'");
    expect(ok('git', 'diff', '--cached')).toBe('');
    write('broken.tsx', 'export const broken= <img />;\n');
    ok('git', 'add', 'broken.tsx');
    const staged = ok('git', 'diff', '--cached');
    const unstaged = ok('git', 'diff');
    expect(run('git', 'commit', '-m', 'must fail').code).not.toBe(0);
    expect(ok('git', 'diff', '--cached')).toBe(staged);
    expect(ok('git', 'diff')).toBe(unstaged);
    expect(readFileSync(join(cwd, 'broken.tsx'), 'utf8')).toBe('export const broken= <img />;\n');
    expect(ok('git', 'stash', 'list')).toBe('');
    ok('git', 'restore', '--staged', 'broken.tsx');
    write('type-error', '');
    write('typed.ts', 'export const typed = 1;\n');
    ok('git', 'add', 'typed.ts');
    expect(run('git', 'commit', '-m', 'type error').code).not.toBe(0);
    rmSync(join(cwd, 'type-error'));
    ok('git', 'commit', '-m', 'types pass');
    const ignored = [
      'src/routeTree.gen.ts',
      'worker-configuration.d.ts',
      '.agents/skills/example/index.ts',
      'drizzle/meta/example.json',
      'tests/reference/example.json',
    ];
    for (const path of ignored) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      write(path, 'deliberately invalid generated content');
    }
    ok('git', 'add', ...ignored);
    ok('git', 'commit', '-m', 'ignored generated files');
    ok(
      'node_modules/.bin/oxlint',
      '--deny-warnings',
      '--no-error-on-unmatched-pattern',
      ...ignored,
    );
    ok('node_modules/.bin/oxfmt', '--check', '--no-error-on-unmatched-pattern', ...ignored);
    for (const path of ignored) {
      expect(readFileSync(join(cwd, path), 'utf8')).toBe('deliberately invalid generated content');
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}, 30_000);
