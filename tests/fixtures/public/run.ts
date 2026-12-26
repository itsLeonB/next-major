import assert from 'node:assert/strict';
import { cp, readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import type { Server } from 'node:http';
import { createD1Control } from '../d1-control';
import { publicationData } from '../catalog-publication';
import { parseArgs } from './arguments';
import { Miniflare, Log, LogLevel, Response, convertV4MiniflareOptions } from 'miniflare';
import { importOpportunity } from '../../../scripts/import-opportunity';
import { withBuildWorkspace } from '../../build/workspace';
import { runLifecycle } from './lifecycle';

process.umask(0o077);
assert(JSON.parse(await readFile('package.json', 'utf8')).devDependencies.miniflare, 'Proof requires a direct Miniflare development dependency');
const features = process.argv[2] === 'features';
const options = parseArgs(process.argv.slice(features ? 3 : 2), features ? 4400 : 4398);
assert(!features || !options.publicationCheck);
await withBuildWorkspace(async scratch => {
  const lifecycle = runLifecycle();
  let mf: Miniflare | undefined;
  let controlServer: Server | undefined;
  let listener: ReturnType<typeof Bun.serve> | undefined;
  // The package command starts this process without provider credentials or dotenv.
  const env = {
    PATH: process.env.PATH!, TMPDIR: tmpdir(), HOME: join(scratch, 'home'), CI: '1', WRANGLER_SEND_METRICS: 'false',
    PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH!,
    NEXTMAJOR_FIXTURE_SOCKET: join(scratch, 'control.sock'),
    NEXTMAJOR_PUBLIC_INDEX: join(scratch, '.output/client/assets/catalog/v1/discovery.json'),
    NEXTMAJOR_PUBLIC_RESULTS: join(scratch, 'results'), NEXTMAJOR_NORMAL_PORT: String(options.port),
  };
  async function command(args: string[], cwd = process.cwd()) {
    lifecycle.check();
    const result = Bun.spawn(args, { cwd, env, stdout: 'inherit', stderr: 'inherit' });
    lifecycle.track(result);
    try { assert.equal(await result.exited, 0, `Command failed: ${args.slice(0, 4).join(' ')}`); lifecycle.check(); }
    finally { lifecycle.track(undefined); }
  }
  let failure: unknown;
  let attempts = 0;
  const deny = () => { attempts++; return new Response('Worker egress denied', { status: 599 }); };
  try {
    const config = features ? 'tests/fixtures/clerk-mock/vite.mock.ts' : 'tests/fixtures/public/vite.normal.ts';
    if (features) {
      await cp('tests/fixtures/catalog-rounds/admissions', join(scratch, 'assets/catalog/admissions'), { recursive: true });
      for (const path of ['tests/fixtures/clerk-mock', 'tests/fixtures/download']) {
        await cp(path, join(scratch, path), { recursive: true });
      }
    } else {
      await cp(config, join(scratch, config));
      await cp('tests/fixtures/catalog-rounds', join(scratch, 'assets/catalog'), { recursive: true });
    }
    await command(['bun', '--no-env-file', 'scripts/prepare-assets.ts'], scratch);
    await command(['node', 'node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--config', config], scratch);
    // Exercise actual workerd outbound dispatch without making an HTTP request.
    const control = new Miniflare(convertV4MiniflareOptions({
      host: '127.0.0.1', port: 0,
      workers: [{ name: 'control', modules: true, script: 'export default { fetch() { return fetch("https://synthetic.invalid/") } }', outboundService: deny }],
      log: new Log(LogLevel.NONE),
    }));
    try {
      assert.equal((await (await control.getWorker('control')).fetch('http://localhost/')).status, 599);
      assert.equal(attempts, 1);
    } finally { await control.dispose(); }
    attempts = 0;
    const port = options.port;
    const directory = join(scratch, '.output');
    const workerDirectory = join(directory, 'server');
    const modules = [join(workerDirectory, 'index.js'),
      ...(await Array.fromAsync(new Bun.Glob('**/*.js').scan(workerDirectory))).filter(file => file !== 'index.js').map(file => join(workerDirectory, file)),
    ].map(path => ({ type: 'ESModule' as const, path }));
    mf = new Miniflare(convertV4MiniflareOptions({
      host: '127.0.0.1', port: 0, d1Persist: join(scratch, `d1-${port}`), log: new Log(LogLevel.NONE),
      workers: [{ name: `proof-${port}`, modulesRoot: workerDirectory, modules,
        compatibilityDate: '2026-12-10', compatibilityFlags: ['nodejs_compat'],
        d1Databases: { DB: `proof-${port}` }, outboundService: deny }],
    }));
    const db = await mf.getD1Database('DB');
    for (const file of (await readdir('drizzle')).filter(file => file.endsWith('.sql')).sort()) {
      for (const statement of (await readFile(join('drizzle', file), 'utf8')).split('--> statement-breakpoint').filter(value => value.trim())) await db.prepare(statement).run();
    }
    if (features) await db.prepare('CREATE TABLE mock_revoked (id TEXT PRIMARY KEY)').run();
    if (features || options.publicationCheck) await importOpportunity(db as unknown as D1Database);
    else {
      await db.prepare('ALTER TABLE catalog_opportunities RENAME TO unused_opportunities').run();
      await db.prepare('ALTER TABLE catalog_documents RENAME TO unused_documents').run();
    }
    const verifyRestored = async () => {
      assert.deepEqual((await db.prepare("SELECT active,json_extract(source,'$.name') AS name FROM catalog_opportunities WHERE id='mext'").all()).results, [{ active: 1, name: 'MEXT Scholarship' }]);
      assert.deepEqual((await db.prepare('SELECT active,count(*) AS count FROM catalog_opportunities GROUP BY active').all()).results, [{ active: 1, count: 413 }]);
      assert.deepEqual((await db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()).results, []);
    };
    const database = db as unknown as D1Database;
    const controls = createD1Control(database, mode => importOpportunity(database, publicationData(mode)), {
      check: lifecycle.check,
      errorMessage: error => error instanceof Error ? error.message : 'Fixture control failed',
    });
    controlServer = controls.server;
    await new Promise<void>((resolve, reject) => { controlServer!.once('error', reject); controlServer!.listen(env.NEXTMAJOR_FIXTURE_SOCKET, resolve); });
    const worker = await mf.getWorker(`proof-${port}`);
    // Serve built static bytes; pass every non-asset HTTP request to the actual Worker.
    listener = Bun.serve({ hostname: '127.0.0.1', port, async fetch(request) {
      if (lifecycle.stopped || controls.restoreFailed || attempts > 0) return new globalThis.Response('Fixture stopped', { status: 503 });
      const pathname = new URL(request.url).pathname;
      if (pathname.startsWith('/assets/')) {
        const path = resolve(directory, 'client', '.' + pathname);
        if (!path.startsWith(join(directory, 'client') + '/')) return new globalThis.Response(null, { status: 404 });
        const file = Bun.file(path);
        return await file.exists() ? new globalThis.Response(file) : new globalThis.Response(null, { status: 404 });
      }
      return worker.fetch(request.url, {
        method: request.method, headers: Object.fromEntries(request.headers),
        body: ['GET', 'HEAD'].includes(request.method) ? undefined : new Uint8Array(await request.arrayBuffer()),
      }) as unknown as Promise<globalThis.Response>;
    } });
    if (options.publicationCheck) {
      for (const [scenario, message] of [['exception', 'deliberate body exception'], ['timeout', 'Test timeout of 30000ms exceeded'], ['restore failure', 'deliberate restore failure']]) {
        lifecycle.check();
        const child = Bun.spawn(['node', 'node_modules/@playwright/test/cli.js', 'test', '--config', 'tests/fixtures/public/publication.config.ts', '--grep', scenario!], { env, stdout: 'pipe', stderr: 'pipe' });
        lifecycle.track(child);
        const [stdout, stderr, code] = await Promise.all([new globalThis.Response(child.stdout).text(), new globalThis.Response(child.stderr).text(), child.exited]);
        lifecycle.track(undefined); lifecycle.check();
        assert.equal(code, 1, `Expected failed ${scenario} probe`);
        assert((stdout + stderr).includes(message!), `Missing ${scenario} failure evidence`);
        if (scenario === 'restore failure') assert(controls.restoreFailed, 'Restore failure must stop the host');
        else { assert(!controls.restoreFailed); await verifyRestored(); }
        console.log(`Publication ${scenario}: expected exit 1; ${scenario === 'restore failure' ? 'host stopped' : 'Catalog and triggers restored'}`);
      }
    } else {
      await command(['node', 'node_modules/@playwright/test/cli.js', 'test', '--config', features ? 'playwright.features.config.ts' : 'playwright.config.ts', ...options.playwright]);
      assert(!controls.restoreFailed, 'Catalog restore failed');
    }
  } catch (error) { failure = error; }
  finally {
    await lifecycle.finish([
      async () => {
        if (!controlServer?.listening) return;
        controlServer.closeAllConnections();
        await new Promise<void>((resolve, reject) => controlServer!.close(error => error ? reject(error) : resolve()));
      },
      () => listener?.stop(true),
      () => mf?.dispose(),
      () => { console.log(features ? 'Feature Worker external attempts after control:' : 'Public Worker external attempts after control:', attempts); assert.equal(attempts, 0, 'Worker external request attempted'); },
    ], failure);
  }
});
