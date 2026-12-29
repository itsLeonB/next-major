import assert from 'node:assert/strict';
import { cp, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { basename, resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Server } from 'node:http';
import { createD1Control, type PublicationMode } from '../d1-control';
import { seedCatalog } from './seed';
import { needsFeaturePublication, parseArgs } from './arguments';
import { Miniflare, Log, LogLevel, Response, convertV4MiniflareOptions } from 'miniflare';
import { withBuildWorkspace } from '../../build/workspace';
import { runLifecycle } from './lifecycle';

process.umask(0o077);
assert(
  JSON.parse(await readFile('package.json', 'utf8')).devDependencies.miniflare,
  'Proof requires a direct Miniflare development dependency',
);
const features = process.argv[2] === 'features';
const options = parseArgs(process.argv.slice(features ? 3 : 2), features ? 4400 : 4398);
await withBuildWorkspace(async (scratch) => {
  const lifecycle = runLifecycle();
  let mf: Miniflare | undefined;
  let controlServer: Server | undefined;
  let listener: ReturnType<typeof Bun.serve> | undefined;
  // The package command starts this process without provider credentials or dotenv.
  const env = {
    PATH: process.env.PATH!,
    TMPDIR: tmpdir(),
    HOME: join(scratch, 'home'),
    CI: '1',
    WRANGLER_SEND_METRICS: 'false',
    PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH!,
    NEXTMAJOR_FIXTURE_SOCKET: join(scratch, 'control.sock'),
    NEXTMAJOR_PUBLIC_RESULTS: join(scratch, 'results'),
    NEXTMAJOR_NORMAL_PORT: String(options.port),
  };
  async function command(args: string[], cwd = process.cwd()) {
    lifecycle.check();
    const result = Bun.spawn(args, { cwd, env, stdout: 'inherit', stderr: 'inherit' });
    lifecycle.track(result);
    try {
      assert.equal(await result.exited, 0, `Command failed: ${args.slice(0, 4).join(' ')}`);
      lifecycle.check();
    } finally {
      lifecycle.track(undefined);
    }
  }
  let failure: unknown;
  let attempts = 0;
  const deny = () => {
    attempts++;
    return new Response('Worker egress denied', { status: 599 });
  };
  try {
    const config = features
      ? 'tests/fixtures/clerk-mock/vite.mock.ts'
      : 'tests/fixtures/public/vite.normal.ts';
    if (features) {
      await seedCatalog(scratch, true);
      await cp('tests/fixtures/calendar-download', join(scratch, 'assets/catalog'), {
        recursive: true,
      });
      for (const path of ['tests/fixtures/clerk-mock', 'tests/fixtures/download']) {
        await cp(path, join(scratch, path), { recursive: true });
      }
    } else {
      await cp(config, join(scratch, config));
    }
    const port = options.port;
    const output = join(scratch, '.output');
    const directoryFor = (mode: PublicationMode) =>
      mode === 'restore' ? output : join(scratch, mode);
    const build = async (mode: PublicationMode) => {
      await command(['bun', '--no-env-file', 'scripts/prepare-assets.ts'], scratch);
      await command(
        [
          'node',
          'node_modules/vite/bin/vite.js',
          'build',
          '--configLoader',
          'native',
          '--config',
          config,
        ],
        scratch,
      );
      if (mode !== 'restore') await rename(output, directoryFor(mode));
      const client = join(directoryFor(mode), 'client');
      const assets = await Array.fromAsync(new Bun.Glob('**/*.json').scan(client));
      const index = 'assets/catalog/v1/discovery.json';
      const { entries, version } = await Bun.file(join(client, index)).json();
      const programs = await Array.fromAsync(
        new Bun.Glob('programs/*.{yaml,yml}').scan(join(scratch, 'assets/catalog')),
      );
      const courses = programs.map(
        (file) => 'assets/catalog/v1/' + version + '/' + file.replace(/\.ya?ml$/, '.json'),
      );
      assert.deepEqual(
        assets.sort(),
        [
          index,
          ...courses,
          ...entries.map(({ detailPath }: { detailPath: string }) => detailPath.slice(1)),
        ].sort(),
        'Unexpected public JSON',
      );
      const modulesRoot = join(directoryFor(mode), 'server');
      const files = await Array.fromAsync(new Bun.Glob('**/*.js').scan(modulesRoot));
      const modules = ['index.js', ...files.filter((file) => file !== 'index.js')].map((file) => ({
        type: 'ESModule' as const,
        path: join(modulesRoot, file),
      }));
      return {
        name: mode,
        modulesRoot,
        modules,
        compatibilityDate: '2026-12-10',
        compatibilityFlags: ['nodejs_compat'],
        d1Databases: { DB: 'proof-' + port },
        outboundService: deny,
      };
    };
    // Each Worker loads its own generated details. All releases use one private D1 binding.
    const workers: Awaited<ReturnType<typeof build>>[] = [];
    if (features && needsFeaturePublication(options.files)) {
      const target = 'assets/catalog/scholarships/chevening';
      const file = join(scratch, target, 'opportunity.yaml');
      const original = await readFile(file, 'utf8');
      await writeFile(file, original.replace('Chevening Scholarship', 'Reviewed Chevening'));
      workers.push(await build('update'));
      await rename(join(scratch, target), join(scratch, 'removed'));
      workers.push(await build('retire'));
      await rename(join(scratch, 'removed'), join(scratch, target));
      await writeFile(file, original);
    } else if (!features) {
      // Only the transfer spec switches to the unmodified Catalog. Playwright accepts file suffixes.
      if (
        !options.files.length ||
        options.files.some((file) => 'scholarship-transfer.spec.ts'.endsWith(basename(file)))
      ) {
        workers.push(await build('catalog'));
      }
      await seedCatalog(scratch, false);
    }
    workers.unshift(await build('restore'));
    // Exercise actual workerd outbound dispatch without making an HTTP request.
    const control = new Miniflare(
      convertV4MiniflareOptions({
        host: '127.0.0.1',
        port: 0,
        workers: [
          {
            name: 'control',
            modules: true,
            script: 'export default { fetch() { return fetch("https://synthetic.invalid/") } }',
            outboundService: deny,
          },
        ],
        log: new Log(LogLevel.NONE),
      }),
    );
    try {
      assert.equal(
        (await (await control.getWorker('control')).fetch('http://localhost/')).status,
        599,
      );
      assert.equal(attempts, 1);
    } finally {
      await control.dispose();
    }
    attempts = 0;
    const runtime = (mode: PublicationMode) => {
      const worker = workers.find((worker) => worker.name === mode);
      assert(worker);
      return convertV4MiniflareOptions({
        host: '127.0.0.1',
        port: 0,
        d1Persist: join(scratch, 'd1-' + port),
        log: new Log(LogLevel.NONE),
        workers: [{ ...worker, name: 'app' }],
      });
    };
    mf = new Miniflare(runtime('restore'));
    let db = await mf.getD1Database('DB');
    for (const file of (await readdir('drizzle')).filter((file) => file.endsWith('.sql')).sort()) {
      for (const statement of (await readFile(join('drizzle', file), 'utf8'))
        .split('--> statement-breakpoint')
        .filter((value) => value.trim()))
        await db.prepare(statement).run();
    }
    if (features) await db.prepare('CREATE TABLE mock_revoked (id TEXT PRIMARY KEY)').run();
    assert.deepEqual(
      (await db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'catalog_%'").all())
        .results,
      [],
    );
    let release: PublicationMode = 'restore';
    const controls = createD1Control(
      () => db as unknown as D1Database,
      async (mode) => {
        if (mode === release) return;
        await mf!.setOptions(runtime(mode));
        db = await mf!.getD1Database('DB');
        release = mode;
      },
      {
        check: lifecycle.check,
        errorMessage: (error) =>
          error instanceof Error ? error.message : 'Fixture control failed',
      },
    );
    controlServer = controls.server;
    await new Promise<void>((resolve, reject) => {
      controlServer!.once('error', reject);
      controlServer!.listen(env.NEXTMAJOR_FIXTURE_SOCKET, resolve);
    });
    // Serve built static bytes; pass every non-asset HTTP request to the actual Worker.
    listener = Bun.serve({
      hostname: '127.0.0.1',
      port,
      async fetch(request) {
        if (lifecycle.stopped || controls.restoreFailed || attempts > 0)
          return new globalThis.Response('Fixture stopped', { status: 503 });
        const directory = directoryFor(release);
        const pathname = new URL(request.url).pathname;
        if (pathname.startsWith('/assets/')) {
          const path = resolve(directory, 'client', '.' + pathname);
          if (!path.startsWith(join(directory, 'client') + '/'))
            return new globalThis.Response(null, { status: 404 });
          const file = Bun.file(path);
          return (await file.exists())
            ? new globalThis.Response(file)
            : new globalThis.Response(null, { status: 404 });
        }
        const worker = await mf!.getWorker('app');
        return worker.fetch(request.url, {
          method: request.method,
          headers: Object.fromEntries(request.headers),
          body: ['GET', 'HEAD'].includes(request.method)
            ? undefined
            : new Uint8Array(await request.arrayBuffer()),
        }) as unknown as Promise<globalThis.Response>;
      },
    });
    await command([
      'node',
      'node_modules/@playwright/test/cli.js',
      'test',
      '--config',
      features ? 'playwright.features.config.ts' : 'playwright.config.ts',
      ...options.playwright,
    ]);
    assert(!controls.restoreFailed, 'Catalog restore failed');
  } catch (error) {
    failure = error;
  } finally {
    await lifecycle.finish(
      [
        async () => {
          if (!controlServer?.listening) return;
          controlServer.closeAllConnections();
          await new Promise<void>((resolve, reject) =>
            controlServer!.close((error) => (error ? reject(error) : resolve())),
          );
        },
        () => listener?.stop(true),
        () => mf?.dispose(),
        () => {
          console.log(
            features
              ? 'Feature Worker external attempts after control:'
              : 'Public Worker external attempts after control:',
            attempts,
          );
          assert.equal(attempts, 0, 'Worker external request attempted');
        },
      ],
      failure,
    );
  }
});
