import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { credentialError, developmentKeys } from './credentials';
import { getPlatformProxy } from 'wrangler';
import { importOpportunity } from '../../../scripts/import-opportunity';
import { publicationData } from '../catalog-publication';
import { observeDownload } from '../download/observe-download';
import { runtimeSocket, withD1Controls } from './runtime';

export async function withRuntime(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-real-'));
  try {
    // Wrangler and the Catalog importer both use cwd-relative state. Never copy local config secrets.
    for (const file of ['assets', 'src', 'drizzle', 'scripts', 'package.json', 'tsconfig.json', 'vite.config.ts', 'wrangler.jsonc']) {
      await cp(file, join(root, file), { recursive: true });
    }
    // Instrument only the disposable copy; Clerk and the download body run unchanged.
    const downloads = join(root, 'src/features/downloads');
    const button = join(downloads, 'private-download.tsx');
    await cp('tests/fixtures/download/callback-observer.ts', join(downloads, 'callback-observer.ts'));
    await writeFile(button, observeDownload(await readFile(button, 'utf8'), './callback-observer'));
    await symlink(resolve('node_modules'), join(root, 'node_modules'));
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const keys = developmentKeys();
  if (!keys) throw Error(credentialError);
  process.umask(0o077);
  await withRuntime(async cwd => {
    const env = { PATH: process.env.PATH!, HOME: cwd, WRANGLER_SEND_METRICS: 'false', CI: '1' };
    const vite = ['node', 'node_modules/vite/bin/vite.js'];
    let stopped = false;
    async function command(args: string[], extra: Record<string, string> = {}) {
      if (stopped) return;
      const child = Bun.spawn(args, { cwd, env: { ...env, ...extra }, stdout: 'ignore', stderr: 'ignore' });
      const stop = () => { stopped = true; child.kill(); };
      process.on('SIGTERM', stop);
      process.on('SIGINT', stop);
      const code = await child.exited;
      process.off('SIGTERM', stop);
      process.off('SIGINT', stop);
      if (code !== 0 && !stopped) throw Error('Real-auth command failed: ' + args.slice(0, 3).join(' '));
    }
    await command(['bun', '--no-env-file', 'scripts/prepare-assets.ts']);
    await command(['node', 'node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', '.wrangler/state']);
    await command(['bun', '--no-env-file', 'scripts/import-opportunity.ts']);
    await command([...vite, 'build', '--configLoader', 'native'], { VITE_CLERK_PUBLISHABLE_KEY: keys.publishableKey });
    await mkdir('.auth-real', { recursive: true, mode: 0o700 });
    const proxy = await getPlatformProxy<Env>({ configPath: join(cwd, 'wrangler.jsonc'), persist: { path: join(cwd, '.wrangler/state/v3') } });
    try {
      await withD1Controls(runtimeSocket(), proxy.env.DB, mode => importOpportunity(proxy.env.DB, publicationData(mode)), () =>
        command([...vite, 'preview', '--configLoader', 'native', '--host', '127.0.0.1', '--port', '4399', '--strictPort'], {
          CLOUDFLARE_INCLUDE_PROCESS_ENV: 'true', CLERK_SECRET_KEY: keys.secretKey, VITE_CLERK_PUBLISHABLE_KEY: keys.publishableKey,
        }));
    } finally { await proxy.dispose(); }
  });
}
