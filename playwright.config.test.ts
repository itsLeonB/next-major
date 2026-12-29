import { expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { needsFeaturePublication, parseArgs } from './tests/fixtures/public/arguments';

const config = new URL('./playwright.config.ts', import.meta.url).href;
for (const project of ['public', 'features'])
  test(project + ' config never loads keys, auth setup or default Wrangler state', () => {
    const features = project === 'features';
    const result = Bun.spawnSync([
      'node',
      '--input-type=module',
      '--eval',
      `
    import assert from 'node:assert/strict';
    import process from 'node:process';
    import { syncBuiltinESMExports } from 'node:module';
    process.loadEnvFile = () => { throw new Error('Must not load credentials'); };
    syncBuiltinESMExports();
    const { default: config } = await import(${JSON.stringify(features ? new URL('./playwright.features.config.ts', import.meta.url).href : config)});
    assert.equal(config.testDir, './tests');
    assert.equal(config.webServer, undefined);
    assert.equal(config.globalSetup, undefined);
    assert.equal(config.retries, 0);
    assert.deepEqual(config.projects.map(p => p.name), ['${project}']);
    assert.equal(config.use.baseURL, 'http://127.0.0.1:${features ? 4400 : 4398}');
    assert.equal(config.use.screenshot, 'off');
    assert.equal(config.snapshotPathTemplate, undefined);
    assert.equal(config.expect?.toHaveScreenshot, undefined);
    assert.equal(config.projects[0].dependencies, undefined);
    if (${features}) {
      assert.deepEqual(config.testMatch, ['**/*-auth.spec.ts', '**/task-focus.spec.ts']);
      assert.deepEqual(config.testIgnore, []);
    } else assert.deepEqual(config.testIgnore, ['**/*-auth.spec.ts', '**/auth-real*.spec.ts', '**/task-focus.spec.ts']);
  `,
    ]);
    expect(result.exitCode, new TextDecoder().decode(result.stderr)).toBe(0);
  });
test('isolated runner accepts only bounded test filters and a single port', () => {
  expect(
    parseArgs([
      '--port',
      '4409',
      'tests/login-focus-policy.spec.ts',
      '--grep',
      'touch',
      '--project=public',
    ]),
  ).toEqual({
    port: 4409,
    files: ['tests/login-focus-policy.spec.ts'],
    playwright: ['tests/login-focus-policy.spec.ts', '--grep', 'touch', '--project=public'],
  });
  expect(
    parseArgs(['--grep', 'home.spec.ts', 'tests/scholarship-transfer.spec.ts:8']).files,
  ).toEqual(['tests/scholarship-transfer.spec.ts']);
  for (const arg of [
    '--suite',
    '--red',
    '--update-snapshots',
    '--update-snapshots=all',
    '--retries=1',
    '--timeout=60000',
    '--workers=8',
    '--config=other.ts',
    '--repeat-each=2',
  ])
    expect(() => parseArgs([arg])).toThrow();
  for (const port of ['0', '65535', '4409.5', 'invalid'])
    expect(() => parseArgs(['--port', port])).toThrow();
});
test('isolated runner forwards valid shards without treating them as file filters', () => {
  for (const args of [['--shard', '2/8'], ['--shard=2/8']]) {
    expect(parseArgs(args)).toEqual({ port: 4398, files: [], playwright: ['--shard=2/8'] });
    expect(needsFeaturePublication(parseArgs(args).files)).toBe(true);
  }
  expect(parseArgs(['--shard=1/4', 'tests/home.spec.ts']).files).toEqual(['tests/home.spec.ts']);
  expect(parseArgs(['--shard=256/256']).playwright).toEqual(['--shard=256/256']);
  for (const value of [
    '',
    '0/4',
    '1/0',
    '5/4',
    '-1/4',
    '1.5/4',
    '1/4/2',
    '1/257',
    '1/4294967296',
    '1/9007199254740992',
  ])
    expect(() => parseArgs([`--shard=${value}`])).toThrow();
  expect(() => parseArgs(['--shard'])).toThrow();
});

test('feature publication builds follow Playwright file regexes without narrowing grep or line filters', () => {
  for (const args of [
    [],
    ['--grep', 'unrelated'],
    ['--project=features'],
    ['tests/plan-lifecycle-auth.spec.ts'],
    ['./tests/plan-lifecycle-auth.spec.ts:218'],
    [resolve('tests/plan-lifecycle-auth.spec.ts')],
    ['plan-lifecycle-auth.spec.ts'],
    ['lifecycle-auth.spec.ts:218'],
    ['auth.spec.ts'],
    ['PLAN-LIFECYCLE-AUTH.spec.ts'],
    ['tests.plan-lifecycle-auth.spec.ts'],
    ['pl.n-lifecycle-auth.spec.ts'],
    ['..spec.ts'],
    ['tests/tasks-auth.spec.ts', 'plan-lifecycle-auth.spec.ts:1', '--grep', 'unrelated'],
  ])
    expect(needsFeaturePublication(parseArgs(args).files), JSON.stringify(args)).toBe(true);
  for (const args of [
    ['tests/tasks-auth.spec.ts'],
    ['tasks-auth.spec.ts:10'],
    ['tests/tasks-auth.spec.ts', 'tests/plans-auth.spec.ts'],
    ['other/plan-lifecycle-auth.spec.ts'],
    ['tests/tasks-auth.spec.ts', '--grep', 'plan-lifecycle-auth.spec.ts'],
    ['tests/tasks-auth.spec.ts', '--project', 'features'],
  ])
    expect(needsFeaturePublication(parseArgs(args).files), JSON.stringify(args)).toBe(false);
});
test('harness bare imports have direct dependency declarations', async () => {
  const manifest = await Bun.file('package.json').json();
  const declared = { ...manifest.dependencies, ...manifest.devDependencies };
  for await (const path of new Bun.Glob('tests/fixtures/**/*.{ts,tsx,mjs}').scan('.')) {
    const text = await Bun.file(path).text();
    for (const match of text.matchAll(/from ['"]([^.'"][^'"]+)['"]/g)) {
      const id = match[1]!;
      if (id.startsWith('node:') || id.startsWith('bun:')) continue;
      const name = id.startsWith('@') ? id.split('/').slice(0, 2).join('/') : id.split('/')[0]!;
      expect(declared[name], `${path}: ${name}`).toBeTruthy();
    }
  }
});
