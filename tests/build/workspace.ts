import { rmSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export async function withBuildWorkspace(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'nextmajor-import-build-'));
  // Miniflare can call process.exit on SIGTERM before the async finally runs.
  const cleanup = () => rmSync(root, { recursive: true, force: true });
  process.once('exit', cleanup);
  try {
    for (const path of [
      'src',
      'assets',
      'scripts',
      'package.json',
      'tsconfig.json',
      'vite.config.ts',
      'wrangler.jsonc',
    ]) {
      await cp(path, join(root, path), { recursive: true });
    }
    // Link read-only packages, not node_modules itself: Vite writes caches beside them.
    await mkdir(join(root, 'node_modules'));
    for (const name of await readdir('node_modules')) {
      if (name.startsWith('.') && name !== '.bin') continue;
      await symlink(resolve('node_modules', name), join(root, 'node_modules', name), 'dir');
    }
    await mkdir(join(root, 'home'));
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
    process.off('exit', cleanup);
  }
}
