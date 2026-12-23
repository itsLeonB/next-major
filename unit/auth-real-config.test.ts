import { expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guardRealLaunch } from '../tests/fixtures/clerk-real/launch';

const config = new URL('../playwright.auth-real.config.ts', import.meta.url).href;
const setup = new URL('../tests/auth-real.setup.ts', import.meta.url).href;
const reporter = new URL('../tests/fixtures/clerk-real/reporter.ts', import.meta.url).href;
const env = { PATH: process.env.PATH!, HOME: tmpdir() };
function child(args: string[]) {
  const result = Bun.spawnSync(args, { env });
  expect(result.exitCode, new TextDecoder().decode(result.stderr)).toBe(0);
}

for (const code of [undefined, 'ENOENT', 'EACCES']) {
  test('real-only config environment loading: ' + (code ?? 'loaded'), () => {
    child(['node', '--input-type=module', '--eval', `
      import assert from 'node:assert/strict';
      import process from 'node:process';
      import { syncBuiltinESMExports } from 'node:module';
      let calls = 0;
      const failure = Object.assign(new Error('offline loader'), { code: ${JSON.stringify(code)} });
      process.loadEnvFile = () => { calls++; ${code ? 'throw failure;' : ''} };
      syncBuiltinESMExports();
      let observed, config;
      try { config = (await import(${JSON.stringify(config)})).default; } catch (error) { observed = error; }
      assert.equal(calls, 1);
      assert.equal(observed, ${code === 'EACCES' ? 'failure' : 'undefined'});
      if (config) {
        assert.equal(config.testDir, './tests');
        assert.equal(config.globalSetup, './tests/auth-real.setup.ts');
        assert.equal(config.testMatch, 'auth-real.spec.ts');
        assert.deepEqual(config.projects.map(p => p.name), ['auth-real']);
        assert.equal(config.retries, 0);
        assert.equal(config.use.trace, 'off'); assert.equal(config.use.video, 'off'); assert.equal(config.use.screenshot, 'off');
        assert.equal(config.preserveOutput, 'never');
        assert.equal(config.webServer.reuseExistingServer, false);
        assert.equal(config.webServer.url, 'http://127.0.0.1:4399');
        assert.equal(config.webServer.command, 'bun --no-env-file tests/fixtures/clerk-real/launch.ts');
      }
    `]);
  });
}

for (const mode of ['success', 'missing', 'failure', 'retry'] as const) {
  test('global setup offline SDK stub: ' + mode, () => {
    child(['bun', '--no-env-file', '--eval', `
      import { mock } from 'bun:test';
      import assert from 'node:assert/strict';
      let calls = 0;
      ${mode !== 'missing' ? "process.env.VITE_CLERK_PUBLISHABLE_KEY = 'pk_test_offline'; process.env.CLERK_SECRET_KEY = 'sk_test_offline';" : ''}
      mock.module('@clerk/testing/playwright', () => ({ clerkSetup: async options => {
        calls++;
        assert.deepEqual(options, { dotenv: false, publishableKey: 'pk_test_offline', secretKey: 'sk_test_offline' });
        ${mode === 'failure' ? "throw Error('do not emit SDK details');" : mode === 'retry' ? "console.warn('[Retry] do not retry'); throw Error('unreachable');" : "process.env.CLERK_FAPI = 'offline.invalid'; process.env.CLERK_TESTING_TOKEN = 'synthetic-not-a-token';"}
      } }));
      const warn = console.warn, error = console.error;
      const { setupRealAuth: setup } = await import(${JSON.stringify(setup)});
      let failure;
      try { await setup(); } catch (error) { failure = error; }
      assert.equal(calls, ${mode === 'missing' ? 0 : 1});
      assert.equal(console.warn, warn); assert.equal(console.error, error);
      ${mode === 'success' ? "assert.equal(failure, undefined); assert.equal(process.env.CLERK_FAPI, 'offline.invalid'); assert.equal(process.env.CLERK_TESTING_TOKEN, 'synthetic-not-a-token');" : "assert(failure instanceof Error); assert(!failure.message.includes('SDK details'));"}
    `]);
  });
}

test('configured real setup and launch entry fail closed before SDK or child execution', () => {
  child(['bun', '--no-env-file', '--eval', `
    import { mock } from 'bun:test';
    import assert from 'node:assert/strict';
    let calls = 0;
    mock.module('@clerk/testing/playwright', () => ({ clerkSetup: async () => { calls++; throw Error('SDK must not run'); } }));
    const setup = (await import(${JSON.stringify(setup)})).default;
    await assert.rejects(setup(), /supported zero-retry/);
    assert.equal(calls, 0);
  `]);
  const launch = readFileSync(new URL('../tests/fixtures/clerk-real/launch.ts', import.meta.url), 'utf8');
  expect(launch).toContain('if (import.meta.main) {\n  requireNoRetryTransport();\n  await launchReal();\n}');
});

test('launch guard refuses non-worktrees and any prior state before command execution', () => {
  const root = mkdtempSync(join(tmpdir(), 'nextmajor-real-guard-'));
  const cwd = process.cwd();
  try {
    expect(() => guardRealLaunch('/home/leon/Projects/itsLeonB/next-major')).toThrow('Primary checkout refused');
    process.chdir(root);
    expect(() => guardRealLaunch(root)).toThrow();
    writeFileSync(join(root, '.git'), 'synthetic offline worktree marker');
    expect(() => guardRealLaunch(root)).not.toThrow();
    mkdirSync(join(root, '.wrangler/state/v3'), { recursive: true });
    expect(() => guardRealLaunch(root)).toThrow('Existing .wrangler refused');
    rmSync(join(root, '.wrangler'), { recursive: true });
    mkdirSync(join(root, '.auth-real'));
    expect(() => guardRealLaunch(root)).toThrow('Existing .auth-real refused');
  } finally {
    process.chdir(cwd);
    rmSync(root, { recursive: true });
  }
  const launch = readFileSync(new URL('../tests/fixtures/clerk-real/launch.ts', import.meta.url), 'utf8');
  expect(launch.indexOf('guardRealLaunch(root);')).toBeLessThan(launch.indexOf('active = spawnChild('));
  expect(launch).toContain("'/home/leon/Projects/itsLeonB/next-major'");
  expect(launch).toContain("'--local', '--persist-to', '.wrangler/state'");
  expect(launch).not.toContain('--force');
  const vite = readFileSync(new URL('../tests/fixtures/clerk-real/vite.real.ts', import.meta.url), 'utf8');
  expect(vite).toContain("import normal from '../../../vite.config.ts'");
  expect(vite).not.toContain('clerk-mock');
  expect(vite).not.toContain('define:');
});

test('launcher runs commands only after guards and stops on a fatal child diagnostic (stub processes)', () => {
  const launch = new URL('../tests/fixtures/clerk-real/launch.ts', import.meta.url).href;
  child(['bun', '--no-env-file', '--eval', `
    import { mock } from 'bun:test';
    import assert from 'node:assert/strict';
    import { EventEmitter } from 'node:events';
    import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
    import { tmpdir } from 'node:os';
    import { join } from 'node:path';
    const root = mkdtempSync(join(tmpdir(), 'nextmajor-real-launch-stub-'));
    const cwd = process.cwd();
    const commands = []; let fatal = false, kills = 0;
    const fakeSpawn = (bin, args, options) => {
      assert.equal(options.cwd, root);
      commands.push([bin, ...args]);
      const child = new EventEmitter(); child.stdout = new EventEmitter(); child.stderr = new EventEmitter();
      child.kill = () => { kills++; queueMicrotask(() => child.emit('exit', null)); return true; };
      queueMicrotask(() => fatal ? child.stderr.emit('data', Buffer.from('ClerkAPIResponseError private raw diagnostic')) : child.emit('exit', 0));
      return child;
    };
    try {
      process.chdir(root);
      const { launchReal } = await import(${JSON.stringify(launch)});
      await assert.rejects(launchReal(root, fakeSpawn)); assert.equal(commands.length, 0);
      writeFileSync(join(root, '.git'), 'offline marker');
      await launchReal(root, fakeSpawn);
      assert.equal(commands.length, 5);
      assert(commands[1].includes('native'));
      assert(commands[2].includes('--local')); assert(commands[2].includes('.wrangler/state'));
      assert(commands[4].includes('127.0.0.1')); assert(commands[4].includes('--strictPort'));
      rmSync(join(root, '.auth-real'), { recursive: true });
      commands.length = 0; fatal = true;
      const messages = []; console.error = value => messages.push(value);
      await assert.rejects(launchReal(root, fakeSpawn));
      assert.equal(commands.length, 1); assert(kills > 0);
      assert(!messages.join('').includes('private raw diagnostic'));
    } finally { process.chdir(cwd); rmSync(root, { recursive: true }); }
  `]);
});

test('fatal reporter stops service failures once, not ordinary UI failures, and emits no raw errors', () => {
  child(['bun', '--no-env-file', '--eval', `
    import assert from 'node:assert/strict';
    const Reporter = (await import(${JSON.stringify(reporter)})).default;
    const messages = [];
    console.log = value => messages.push(value); console.error = value => messages.push(value);
    let stops = 0;
    process.kill = (pid, signal) => { assert.equal(pid, process.pid); assert.equal(signal, 'SIGINT'); stops++; return true; };
    const reporter = new Reporter();
    reporter.onError({ message: 'ordinary locator timeout private detail' });
    assert.equal(stops, 0);
    reporter.onStdErr('ClerkAPI'); reporter.onStdErr('ResponseError secret detail');
    reporter.onError({ message: 'ClerkAPIResponseError' });
    assert.equal(stops, 1);
    assert(!messages.join('').includes('secret detail'));
    assert(!messages.join('').includes('private detail'));
  `]);
});

test('Playwright global setup environment reaches a separate worker; setup failure runs no bodies', () => {
  const root = mkdtempSync(join(tmpdir(), 'nextmajor-real-env-proof-'));
  const playwright = new URL('../node_modules/@playwright/test/index.mjs', import.meta.url).href;
  const cli = new URL('../node_modules/@playwright/test/cli.js', import.meta.url).pathname;
  try {
    writeFileSync(join(root, 'setup.mjs'), `export default async () => { process.env.CLERK_FAPI = 'offline.invalid'; process.env.CLERK_TESTING_TOKEN = 'synthetic-not-a-token'; };`);
    writeFileSync(join(root, 'worker.spec.mjs'), `import { test, expect } from ${JSON.stringify(playwright)}; test('synthetic environment inherited', () => { expect(process.env.CLERK_FAPI).toBe('offline.invalid'); expect(process.env.CLERK_TESTING_TOKEN).toBe('synthetic-not-a-token'); });`);
    writeFileSync(join(root, 'config.mjs'), `export default { testDir: ${JSON.stringify(root)}, testMatch: 'worker.spec.mjs', globalSetup: './setup.mjs', workers: 1, retries: 0, reporter: 'line', outputDir: './results' };`);
    const args = ['node', cli, 'test', '--config', join(root, 'config.mjs')];
    const options = { env: { ...env, PWTEST_CACHE_DIR: join(root, 'cache') }, cwd: root };
    const success = Bun.spawnSync(args, options);
    expect(success.exitCode, new TextDecoder().decode(success.stderr)).toBe(0);
    expect(new TextDecoder().decode(success.stdout)).toContain('1 passed');
    writeFileSync(join(root, 'setup.mjs'), `export default async () => { throw Error('synthetic setup failure'); };`);
    const failure = Bun.spawnSync(args, options);
    expect(failure.exitCode).toBe(1);
    expect(new TextDecoder().decode(failure.stdout)).not.toContain('1 passed');
  } finally { rmSync(root, { recursive: true }); }
});

test('four real contract groups retain visible forms and native RPC checks without repeated setup', () => {
  const spec = readFileSync(new URL('../tests/auth-real.spec.ts', import.meta.url), 'utf8');
  expect(spec.match(/^test\('/gm)).toHaveLength(4);
  for (const forbidden of ['test.skip', 'beforeAll', 'clerkSetup', 'setActive', 'storageState', 'clock.', 'signIn.create']) expect(spec.includes(forbidden)).toBe(false);
  for (const required of ['Create account', 'Send email code', 'Verify code', '+clerk_test@example.com', '401', '403', '404', 'readServerFnError', 'encodeServerFnRequest', 'writeAndReadPlan']) expect(spec.includes(required)).toBe(true);
});
