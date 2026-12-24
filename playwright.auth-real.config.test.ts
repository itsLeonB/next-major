import { expect, test } from 'bun:test';
import { signupUserId, cleanupUsers, runUsers } from './tests/fixtures/clerk-real/users';
import { withRuntime } from './tests/fixtures/clerk-real/launch';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const config = new URL('./playwright.auth-real.config.ts', import.meta.url).href;
const setup = new URL('./tests/auth-real.setup.ts', import.meta.url).href;
const reporter = new URL('./tests/fixtures/clerk-real/reporter.ts', import.meta.url).pathname;
const env = { VITE_CLERK_PUBLISHABLE_KEY: 'pk_test_offline', CLERK_SECRET_KEY: 'sk_test_offline', PATH: process.env.PATH!, HOME: tmpdir() };
function child(args: string[]) {
  const result = Bun.spawnSync(args, { env: args[0] === 'node' ? env : { PATH: env.PATH, HOME: env.HOME } });
  expect(result.exitCode, new TextDecoder().decode(result.stderr)).toBe(0);
}

test('real config loads optional root .env from another cwd and keeps explicit inputs', () => {
  const root = mkdtempSync(join(tmpdir(), 'nextmajor-config-'));
  try {
    const cwd = join(root, 'tests');
    mkdirSync(cwd);
    symlinkSync(new URL('./node_modules', import.meta.url), join(root, 'node_modules'));
    for (const file of ['package.json', 'playwright.auth-real.config.ts', 'tests/fixtures/clerk-real/credentials.ts', 'tests/fixtures/clerk-real/reporter.ts', 'tests/auth-real.setup.ts']) {
      cpSync(file, join(root, file));
    }
    function check(present: boolean) {
      const result = Bun.spawnSync(['node', '--input-type=module', '--eval', `
        const { default: config } = await import('../playwright.auth-real.config.ts');
        if (Boolean(config.webServer) !== ${present} || process.env.CLERK_SECRET_KEY !== 'sk_test_explicit') process.exit(1);
      `], { cwd, env: { PATH: env.PATH, HOME: root, CLERK_SECRET_KEY: 'sk_test_explicit' } });
      expect(result.exitCode).toBe(0);
    }
    check(false);
    writeFileSync(join(root, '.env'), 'VITE_CLERK_PUBLISHABLE_KEY=pk_test_fixture\nCLERK_SECRET_KEY=sk_test_file\n');
    check(true);
    // Discovery evaluates the real config and spec, but starts no server or Clerk session.
    writeFileSync(join(cwd, 'auth-real.spec.ts'), `
      import { test } from '@playwright/test';
      if (process.env.CLERK_SECRET_KEY !== 'sk_test_explicit' || process.env.VITE_CLERK_PUBLISHABLE_KEY !== 'pk_test_fixture') throw Error('Unexpected test inputs');
      test('fixture inputs', () => {});
    `);
    const listed = Bun.spawnSync(['bun', 'run', 'test:auth-real', '--', '--list', '--reporter=list'], {
      cwd: root, env: { PATH: env.PATH, HOME: root, CLERK_SECRET_KEY: 'sk_test_explicit' },
    });
    expect(listed.exitCode, listed.stderr.toString()).toBe(0);
    expect(listed.stdout.toString()).toContain('fixture inputs');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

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
        assert.deepEqual(config.testMatch, ['auth-real.spec.ts', 'personal-calendar-auth.spec.ts', 'private-opportunities-auth.spec.ts', 'goals-auth.spec.ts', 'tasks-auth.spec.ts', 'task-focus.spec.ts', 'plans-auth.spec.ts', 'plan-lifecycle-auth.spec.ts', 'downloads-auth.spec.ts', 'support-auth.spec.ts', 'shell-auth.spec.ts']);
        assert.equal(config.snapshotPathTemplate, '{testDir}/reference/{arg}{ext}');
        assert.equal(config.expect.toHaveScreenshot.animations, 'disabled');
        assert.equal(config.expect.toHaveScreenshot.maxDiffPixels, 0);
        assert.equal(config.use.deviceScaleFactor, 1);
        assert.deepEqual(config.projects.map(p => p.name), ['auth-real']);
        assert.equal(config.retries, 0);
        assert.equal(config.use.trace, 'off'); assert.equal(config.use.video, 'off'); assert.equal(config.use.screenshot, 'off');
        assert.equal(config.preserveOutput, 'never');
        assert.equal(config.webServer.reuseExistingServer, false);
        assert.equal(config.webServer.url, 'http://127.0.0.1:4399/assets/brand.svg');
        assert.equal(config.webServer.command, 'bun tests/fixtures/clerk-real/launch.ts');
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
        ${mode === 'failure' ? "throw Error('do not emit SDK details');" : mode === 'retry' ? "console.warn('[Retry]');" : "process.env.CLERK_FAPI = 'offline.invalid'; process.env.CLERK_TESTING_TOKEN = 'synthetic-not-a-token';"}
      } }));
      const warn = console.warn, error = console.error;
      const { default: setup } = await import(${JSON.stringify(setup)});
      let failure;
      try { await setup(); } catch (error) { failure = error; }
      assert.equal(calls, ${mode === 'missing' ? 0 : 1});
      assert.equal(console.warn, warn); assert.equal(console.error, error);
      ${mode === 'success' ? "assert.equal(failure, undefined); assert.equal(process.env.CLERK_FAPI, 'offline.invalid'); assert.equal(process.env.CLERK_TESTING_TOKEN, 'synthetic-not-a-token');" : mode === 'retry' ? "assert.equal(failure, undefined);" : "assert(failure instanceof Error); assert(!failure.message.includes('SDK details'));"}
    `]);
  });
}

test('CLI retries cannot rerun real tests', () => {
  child(['bun', '--no-env-file', '--eval', `
    import assert from 'node:assert/strict';
    const { default: setup } = await import(${JSON.stringify(setup)});
    await assert.rejects(setup({ projects: [{ retries: 1 }] }), /Playwright retries/);
  `]);
});

test('missing or production credentials stop before any browser work and name both required inputs', () => {
  for (const prefix of ['', 'live']) {
    const result = Bun.spawnSync(['node', 'node_modules/@playwright/test/cli.js', 'test', '--config', 'playwright.auth-real.config.ts'], {
      env: { ...env, VITE_CLERK_PUBLISHABLE_KEY: prefix ? 'pk_live_invalid' : '', CLERK_SECRET_KEY: prefix ? 'sk_live_invalid' : '' },
    });
    expect(result.exitCode).toBe(1);
    const output = result.stdout.toString() + result.stderr.toString();
    expect(output).toContain('VITE_CLERK_PUBLISHABLE_KEY');
    expect(output).toContain('CLERK_SECRET_KEY');
    expect(output).not.toContain('live_invalid');
    expect(output).toContain('tests started: 0');
  }
});

test('real runs start beside an orphan socket and clean only their own controls', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'nextmajor-orphan-'));
  const runtime = new URL('./tests/fixtures/clerk-real/runtime.ts', import.meta.url).href;
  try {
    mkdirSync(join(cwd, '.auth-real'));
    const orphan = join(cwd, '.auth-real/control.sock');
    const interrupted = Bun.spawnSync(['node', '-e', `require('node:net').createServer().listen(process.argv[1], () => process.exit())`, orphan], { env });
    expect(interrupted.exitCode).toBe(0);
    const inode = statSync(orphan).ino;
    const paths = new Set<string>();
    for (const code of [0, 1]) {
      const launch = `
        const { runtimeSocket, withD1Controls, runtimeControl } = await import(${JSON.stringify(runtime)});
        const socket = runtimeSocket();
        await withD1Controls(socket, {}, async () => {}, async () => {
          await runtimeControl('publish', 'restore');
          console.log(socket);
          if (${code}) process.exit(1);
        });
      `;
      const result = Bun.spawnSync(['node', '--input-type=module', '--eval', `
        import { spawnSync } from 'node:child_process';
        await import(${JSON.stringify(config)});
        const child = spawnSync('bun', ['--no-env-file', '--eval', ${JSON.stringify(launch)}], { stdio: 'inherit' });
        process.exitCode = child.status;
      `], { cwd, env: { ...env, TMPDIR: cwd } });
      expect(result.exitCode).toBe(code);
      const socket = result.stdout.toString().trim();
      expect(socket.startsWith(cwd + '/')).toBe(true);
      expect(existsSync(dirname(socket))).toBe(false);
      expect(statSync(orphan).ino).toBe(inode);
      paths.add(socket);
    }
    expect(paths.size).toBe(2);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test('Playwright exit removes interrupted build and D1 state without touching sibling runs', () => {
  const parent = mkdtempSync(join(tmpdir(), 'nextmajor-interrupt-'));
  try {
    const sibling = mkdtempSync(join(parent, 'nextmajor-real-'));
    writeFileSync(join(sibling, 'state'), 'unrelated');
    const launch = `
      import { withRuntime } from './tests/fixtures/clerk-real/launch';
      import { mkdirSync, writeFileSync } from 'node:fs';
      await withRuntime(async root => {
        mkdirSync(root + '/.wrangler/state', { recursive: true });
        writeFileSync(root + '/.wrangler/state/db', 'owned');
        writeFileSync(1, root);
        process.kill(process.pid, 'SIGTERM');
        await new Promise(() => {});
      });
    `;
    const result = Bun.spawnSync(['node', '--input-type=module', '--eval', `
      import { spawnSync } from 'node:child_process';
      const { default: config } = await import(${JSON.stringify(config)});
      const child = spawnSync('bun', ['--no-env-file', '--eval', ${JSON.stringify(launch)}], {
        env: { ...process.env, ...config.webServer.env }, stdio: 'inherit',
      });
      if (child.signal !== 'SIGTERM') process.exit(1);
    `], { env: { ...env, TMPDIR: parent } });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    const build = result.stdout.toString();
    expect(build).toStartWith(parent + '/');
    expect(existsSync(build)).toBe(false);
    expect(readFileSync(join(sibling, 'state'), 'utf8')).toBe('unrelated');
  } finally { rmSync(parent, { recursive: true, force: true }); }
});

test('real builds and D1 have a fresh temporary root even after a failed run', async () => {
  let previous = '';
  await expect(withRuntime(async root => {
    previous = root;
    expect(root.startsWith(tmpdir() + '/nextmajor-real-')).toBe(true);
    writeFileSync(join(root, 'state'), 'owned');
    throw Error('build failed');
  })).rejects.toThrow('build failed');
  expect(() => readFileSync(join(previous, 'state'))).toThrow();
  await withRuntime(async root => {
    expect(root).not.toBe(previous);
    expect(() => readFileSync(join(root, '.env'))).toThrow();
  });
});

test('only a completed signup for this exact address proves ownership', () => {
  const signup = { status: 'complete', emailAddress: 'fresh', createdUserId: 'user_new' };
  expect(signupUserId(signup, 'fresh')).toBe('user_new');
  expect(signupUserId(signup, 'other')).toBeUndefined();
  expect(signupUserId({ ...signup, status: 'missing_requirements' }, 'fresh')).toBeUndefined();
  expect(signupUserId({ ...signup, createdUserId: null }, 'fresh')).toBeUndefined();
});

for (const lookup of ['found', 'unrelated', 'failed'] as const) {
  test('lost Clerk creation response: ' + lookup, async () => {
    const deleted: string[] = [];
    const created = new Map<string, string>();
    const accounts = runUsers({
      async createUser({ externalId }) {
        const id = created.size ? 'user_lost' : 'user_known';
        created.set(externalId, id);
        if (id === 'user_lost') throw Error('lost response');
        return { id };
      },
      async getUserList({ externalId: [marker] }) {
        if (lookup === 'failed') throw Error('private diagnostic');
        const externalId = lookup === 'found' ? marker : marker + '-other';
        return { data: [{ id: lookup === 'found' ? created.get(marker)! : 'user_other', externalId }] };
      },
      async deleteUser(id) { deleted.push(id); },
    });
    await accounts.create('first');
    await expect(accounts.create('second')).rejects.toThrow('Clerk fixture createUser status=unknown category=other');
    expect(created.size).toBe(2);
    if (lookup === 'found') await accounts.cleanup();
    else await expect(accounts.cleanup()).rejects.toThrow(/^Real-auth user cleanup failed/);
    expect(deleted).toEqual(lookup === 'found' ? ['user_known', 'user_lost'] : ['user_known']);
  });
}

test('cleanup attempts all created IDs and discards provider diagnostics', async () => {
  const deleted: string[] = [];
  await expect(cleanupUsers(new Set(['first', 'second']), async id => {
    deleted.push(id);
    if (id === 'first') throw Error('sensitive');
  })).rejects.toThrow(/^Real-auth user cleanup failed: Clerk fixture deleteUser status=unknown category=other$/);
  expect(deleted).toEqual(['first', 'second']);
});

test('a teardown error remains visible alongside the original failure without private diagnostics', () => {
  const root = mkdtempSync(join(tmpdir(), 'nextmajor-real-cleanup-'));
  const playwright = new URL('./node_modules/@playwright/test/index.mjs', import.meta.url).href;
  const cli = new URL('./node_modules/@playwright/test/cli.js', import.meta.url).pathname;
  try {
    writeFileSync(join(root, 'package.json'), '{"type":"module"}');
    writeFileSync(join(root, 'auth-real.spec.ts'), `
      import { test as base } from ${JSON.stringify(playwright)};
      const test = base.extend({ user: async ({}, use) => {
        await use('student');
        throw Error('Real-auth user cleanup failed: private diagnostic');
      } });
      test('signup private diagnostic', async ({ user }) => {
        console.warn('[Retry] private diagnostic');
        throw Error('private diagnostic\\nReceived:\\n    at ' + ${JSON.stringify(new URL('./tests/auth-real.spec.ts', import.meta.url).pathname)} + ':123456789012:4');
      });
    `);
    const result = Bun.spawnSync(['node', cli, 'test', '--reporter', reporter], { cwd: root, env });
    expect(result.exitCode).toBe(1);
    const output = result.stdout.toString() + result.stderr.toString();
    expect(output).toContain('tests started: 1');
    expect(output).toContain('Contract failed (other)');
    expect(output).not.toContain('123456789012');
    expect(output).not.toContain('failed at');
    expect(output).not.toContain('Test declared at');
    expect(output).toContain('Real-auth user cleanup failed');
    expect(output).not.toContain('private diagnostic');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('Playwright global setup environment reaches a separate worker; setup failure runs no bodies', () => {
  const root = mkdtempSync(join(tmpdir(), 'nextmajor-real-env-proof-'));
  const playwright = new URL('./node_modules/@playwright/test/index.mjs', import.meta.url).href;
  const cli = new URL('./node_modules/@playwright/test/cli.js', import.meta.url).pathname;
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
