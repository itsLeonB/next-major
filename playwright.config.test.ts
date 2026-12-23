import { expect, test } from 'bun:test';
import { parseArgs } from './tests/fixtures/clerk-mock/arguments';

const config = new URL('./playwright.config.ts', import.meta.url).href;
test('public/features config never loads keys, auth setup or default Wrangler state', () => {
  const result = Bun.spawnSync(['node', '--input-type=module', '--eval', `
    import assert from 'node:assert/strict';
    import process from 'node:process';
    import { syncBuiltinESMExports } from 'node:module';
    process.loadEnvFile = () => { throw new Error('Must not load credentials'); };
    syncBuiltinESMExports();
    const { default: config } = await import(${JSON.stringify(config)});
    assert.equal(config.testDir, './tests');
    assert.equal(config.webServer, undefined);
    assert.equal(config.globalSetup, undefined);
    assert.equal(config.retries, 0);
    assert.equal(config.use.timezoneId, 'Asia/Jakarta');
    assert.equal(config.use.deviceScaleFactor, 1);
    assert.equal(config.use.locale, 'en-GB');
    for (const name of ['trace', 'video', 'screenshot']) assert.equal(config.use[name], 'off');
    assert.equal(config.snapshotPathTemplate, '{testDir}/reference/{arg}{ext}');
    assert.equal(config.expect.toHaveScreenshot.maxDiffPixels, 0);
    assert.equal(config.expect.toHaveScreenshot.animations, 'disabled');
    assert.deepEqual(config.projects.map(p => p.name), ['public', 'features-mocked']);
    assert.notEqual(config.projects[0].use.baseURL, config.use.baseURL);
    assert.equal(config.projects[0].use.baseURL, 'http://127.0.0.1:4398');
    for (const project of config.projects) assert.equal(project.dependencies, undefined);
    assert(config.testIgnore.includes('**/auth-real*.spec.ts'));
    assert.deepEqual(config.projects[0].testIgnore, ['**/*-auth.spec.ts', '**/auth-real*.spec.ts', '**/task-focus.spec.ts']);
    assert.deepEqual(config.projects[1].testIgnore, ['**/personal-calendar-auth.spec.ts', '**/private-opportunities-auth.spec.ts', '**/goals-auth.spec.ts', '**/tasks-auth.spec.ts', '**/plans-auth.spec.ts', '**/plan-lifecycle-auth.spec.ts', '**/downloads-auth.spec.ts', '**/support-auth.spec.ts', '**/shell-auth.spec.ts']);
  `]);
  expect(result.exitCode, new TextDecoder().decode(result.stderr)).toBe(0);
});
test('isolated runner accepts only bounded test filters and a distinct port pair', () => {
  expect(parseArgs(['--suite', 'public', '--port', '4409', 'tests/login-focus-policy.spec.ts', '--grep', 'touch', '--project=public'])).toEqual({ suite: 'public', port: 4409, red: false, publicationCheck: false, playwright: ['tests/login-focus-policy.spec.ts', '--grep', 'touch', '--project=public'] });
  for (const arg of ['--update-snapshots', '--retries=1', '--timeout=60000', '--workers=8', '--config=other.ts', '--repeat-each=2']) expect(() => parseArgs([arg])).toThrow();
  for (const port of ['0', '65535', '4409.5', 'invalid']) expect(() => parseArgs(['--port', port])).toThrow();
});
test('harness bare imports have direct dependency declarations', async () => {
  const manifest = await Bun.file('package.json').json();
  const declared = { ...manifest.dependencies, ...manifest.devDependencies };
  for await (const path of new Bun.Glob('tests/fixtures/clerk-mock/*.{ts,tsx,mjs}').scan('.')) {
    const text = await Bun.file(path).text();
    for (const match of text.matchAll(/from ['"]([^.'"][^'"]+)['"]/g)) {
      const id = match[1]!;
      if (id.startsWith('node:') || id.startsWith('bun:')) continue;
      const name = id.startsWith('@') ? id.split('/').slice(0, 2).join('/') : id.split('/')[0]!;
      expect(declared[name], `${path}: ${name}`).toBeTruthy();
    }
  }
  expect(declared.miniflare).toBe('5.20261201.0-beta');
});
