import assert from 'node:assert/strict';
import { lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { requireNoRetryTransport } from './no-retry-policy';

export function guardRealLaunch(root: string) {
  const primary = '/home/leon/Projects/itsLeonB/next-major';
  assert.notEqual(resolve(root), primary, 'Primary checkout refused');
  assert.notEqual(realpathSync(root), primary, 'Primary checkout refused');
  assert.equal(realpathSync(root), realpathSync(process.cwd()), 'Run from the owned worktree root');
  assert(lstatSync(resolve(root, '.git')).isFile(), 'A separate Git worktree is required');
  for (const path of ['.wrangler', '.auth-real']) {
    let present = false;
    try { lstatSync(resolve(root, path)); present = true; }
    catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error; }
    assert(!present, `Existing ${path} refused; use a fresh owned worktree`);
  }
}

export async function launchReal(root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'), spawnChild: typeof spawn = spawn) {
  guardRealLaunch(root); // Must precede every build, DB and server command.
  process.umask(0o077);
  mkdirSync(resolve(root, '.auth-real'), { mode: 0o700 });
  let active: ReturnType<typeof spawn> | undefined;
  let stopping = false;
  const stop = () => { stopping = true; active?.kill('SIGTERM'); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  async function command(args: string[]) {
    assert(!stopping, 'Real-auth launch stopped');
    await new Promise<void>((done, fail) => {
      active = spawnChild(args[0], args.slice(1), { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
      let tail = '';
      const inspect = (chunk: Buffer) => {
        tail = (tail + String(chunk)).slice(-4096);
        if (/ClerkAPIResponseError|Failed to fetch testing token from Clerk API|\[Retry\]/.test(tail)) {
          console.error('REAL_AUTH_FATAL_SERVICE');
          stop();
        }
      };
      active.stdout?.on('data', inspect);
      active.stderr?.on('data', inspect);
      active.once('error', () => fail(new Error('Real-auth child could not start')));
      active.once('exit', code => code === 0 ? done() : fail(new Error('Real-auth child failed; execution stopped')));
    });
  }
  try {
    await command(['bun', '--no-env-file', 'scripts/prepare-assets.ts']);
    await command(['node', 'node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--config', 'tests/fixtures/clerk-real/vite.real.ts']);
    await command(['node', 'node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'nextmajor-local', '--local', '--persist-to', '.wrangler/state']);
    await command(['bun', '--no-env-file', 'scripts/import-opportunity.ts']);
    await command(['node', 'node_modules/vite/bin/vite.js', 'preview', '--configLoader', 'native', '--config', 'tests/fixtures/clerk-real/vite.real.ts', '--host', '127.0.0.1', '--port', '4399', '--strictPort']);
  } finally {
    stop();
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}

if (import.meta.main) {
  requireNoRetryTransport();
  await launchReal();
}
